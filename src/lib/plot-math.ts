export type AxisValue=number|string|boolean;
export type Point={x:AxisValue;y:AxisValue;sample:string;run:string;id:string;dimensions:Record<string,unknown>;provenance?:Record<string,unknown>};
const rateKeys=["bps","actual_ratio","requested_ratio","requested_bps"];
const codecKeys=["codec","group_size","spectral_levels","mct_offset","reversible","transform","method","codec_profile","codestream_scope"];
export const stageOrder=["projection","normalization","absorbance","padding","reconstruction"];
export const variantOrder=["quick_4rows","slab_16rows","slab_32rows","full"];
export const axisName=(axis:string)=>axis.split(":")[1]??axis;
export const pointValue=(point:Point,key:string)=>key==="sample"?point.sample:key==="run_id"?point.run:String(point.dimensions[key]??point.provenance?.[key]??"(unspecified)");
export function seriesKey(p:Point,x:string,y:string,ignore:string[]=[]){
  const dims={...p.dimensions};
  for(const key of ignore)delete dims[key];
  for(const a of [x,y]){
    const key=axisName(a);delete dims[key];
    if(rateKeys.includes(key))for(const rate of rateKeys)delete dims[rate];
  }
  return JSON.stringify([p.sample,p.run,Object.entries(dims).sort(([a],[b])=>a.localeCompare(b))]);
}
export function groupSeries(points:Point[],x:string,y:string){
  const groups=new Map<string,Point[]>();
  for(const p of points){
    const key=seriesKey(p,x,y),previous=groups.get(key);
    if(previous)previous.push(p);else groups.set(key,[p]);
  }
  return [...groups.values()];
}

// Bucket extrema and endpoints in x order; no averaging or interpolation.
export function previewPoints(points:Point[],limit=1200){
  if(points.length<=limit||!points.every(p=>typeof p.x==="number"&&typeof p.y==="number"))return points;
  const ordered=[...points].sort((a,b)=>Number(a.x)-Number(b.x));
  const result:Point[]=[ordered[0]];
  const buckets=Math.max(1,Math.floor((limit-2)/2)),interior=ordered.length-2;
  for(let bucket=0;bucket<buckets;bucket++){
    const start=1+Math.floor(bucket*interior/buckets),end=1+Math.floor((bucket+1)*interior/buckets);
    if(start>=end)continue;
    let lo=start,hi=start;
    for(let i=start+1;i<end;i++){if(Number(ordered[i].y)<Number(ordered[lo].y))lo=i;if(Number(ordered[i].y)>Number(ordered[hi].y))hi=i;}
    for(const index of [...new Set([lo,hi])].sort((a,b)=>a-b))result.push(ordered[index]);
  }
  result.push(ordered[ordered.length-1]);
  return result;
}
export function numericSummary(values:number[]){
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!sorted.length)return null;
  const q=(p:number)=>{const index=(sorted.length-1)*p,lower=Math.floor(index);return sorted[lower]+(sorted[Math.min(lower+1,sorted.length-1)]-sorted[lower])*(index-lower);};
  return {count:sorted.length,min:sorted[0],p05:q(.05),median:q(.5),p95:q(.95),max:sorted[sorted.length-1]};
}

export type CurvePoint={rate:number;quality:number};
function validCurve(points:CurvePoint[]){
  const sorted=[...points].sort((a,b)=>a.rate-b.rate);
  return sorted.length>=2&&sorted.every((p,i)=>Number.isFinite(p.quality)&&Number.isFinite(p.rate)&&p.rate>0&&(!i||p.rate>sorted[i-1].rate))?sorted:null;
}
function interpolate(points:{x:number;y:number}[],x:number){
  if(x<points[0].x||x>points[points.length-1].x)return null;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(x<=b.x)return a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);
  }
  return points[points.length-1].y;
}
export function matchedRateComparison(baseline:CurvePoint[],candidate:CurvePoint[]){
  const a=validCurve(baseline),b=validCurve(candidate);
  if(!a||!b)return [];
  const curve=a.map(p=>({x:Math.log(p.rate),y:p.quality}));
  return b.flatMap(p=>{
    const ref=interpolate(curve,Math.log(p.rate));
    return ref===null?[]:[{rate:p.rate,baseline:ref,candidate:p.quality,difference:p.quality-ref,ratio:ref!==0?p.quality/ref:null}];
  });
}
// Bjøntegaard-style integration with piecewise-linear log-rate vs quality.
// Strictly monotonic curves and common quality interval; never extrapolate.
export function linearBDRate(baseline:CurvePoint[],candidate:CurvePoint[]){
  const make=(points:CurvePoint[])=>{
    const byRate=validCurve(points);
    if(!byRate||byRate.length<4||!byRate.every((p,i)=>!i||p.quality>byRate[i-1].quality))return null;
    return byRate.map(p=>({x:p.quality,y:Math.log(p.rate)}));
  };
  const a=make(baseline),b=make(candidate);
  if(!a||!b)return null;
  const low=Math.max(a[0].x,b[0].x),high=Math.min(a[a.length-1].x,b[b.length-1].x);
  if(!(low<high))return null;
  const knots=[...new Set([low,...a.map(p=>p.x).filter(x=>x>low&&x<high),...b.map(p=>p.x).filter(x=>x>low&&x<high),high])].sort((u,v)=>u-v);
  const delta=(x:number)=>interpolate(b,x)!-interpolate(a,x)!;
  let integral=0;
  for(let i=1;i<knots.length;i++)integral+=(knots[i]-knots[i-1])*(delta(knots[i])+delta(knots[i-1]))/2;
  return {percent:100*Math.expm1(integral/(high-low)),low,high};
}
export function codecComparisons(points:Point[],baseline:string,candidate:string,x:string,y:string){
  if(axisName(x)!=="bps"||!["psnr_db","mse","range_normalized_mse"].includes(axisName(y))||baseline===candidate)return [];
  const pairs=new Map<string,{baseline:Point[][];candidate:Point[][]}>();
  for(const group of groupSeries(points,x,y)){
    const codec=group[0].dimensions.codec;
    if(codec!==baseline&&codec!==candidate)continue;
    // The coding settings may differ by design; every other condition AND run
    // must match. Multiple configurations on either side are ambiguous.
    const key=seriesKey(group[0],x,y,codecKeys);
    const pair=pairs.get(key)??{baseline:[],candidate:[]};
    pair[codec===baseline?"baseline":"candidate"].push(group);pairs.set(key,pair);
  }
  return [...pairs.values()].flatMap(pair=>{
    if(pair.baseline.length!==1||pair.candidate.length!==1)return [];
    const a=pair.baseline[0],b=pair.candidate[0];
    const toCurve=(group:Point[])=>group.flatMap(p=>typeof p.x==="number"&&typeof p.y==="number"?[{rate:p.x,quality:p.y}]:[]);
    const rows=matchedRateComparison(toCurve(a),toCurve(b)).map(row=>axisName(y)==="psnr_db"?{...row,ratio:null}:row);
    const bd=axisName(y)==="psnr_db"?linearBDRate(toCurve(a),toCurve(b)):null;
    if(!rows.length&&!bd)return [];
    return [{sample:a[0].sample,run:a[0].run,baseline:a[0].dimensions,candidate:b[0].dimensions,rows,bd}];
  });
}
