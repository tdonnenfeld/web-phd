"use client";
import {useEffect,useMemo,useRef,useState} from "react";

type Options={samples:string[];metrics:string[];dimensions:string[];stages:string[];ratios:string[]};
type Point={x:number|string|boolean;y:number|string|boolean;sample:string;run:string;id:string;dimensions:Record<string,unknown>};
const colors=["#2563eb","#dc2626","#059669","#9333ea","#d97706","#0891b2","#db2777","#64748b"];
const name=(axis:string)=>axis.split(":")[1]??axis;
function download(body:string,type:string,file:string){
  const url=URL.createObjectURL(new Blob([body],{type}));
  const a=document.createElement("a");a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function coordinate(values:Point["x"][],log:boolean){
  const numeric=values.every(v=>typeof v==="number");
  const categories=[...new Set(values.map(String))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  const transform=(v:Point["x"])=>numeric?(log?Math.log10(Number(v)):Number(v)):categories.indexOf(String(v));
  const nums=values.map(transform).filter(Number.isFinite);
  let min=Infinity,max=-Infinity;for(const n of nums){min=Math.min(min,n);max=Math.max(max,n);}
  if(!nums.length){min=0;max=1;}if(min===max){min-=numeric?Math.abs(min)*.05||.5:.5;max+=numeric?Math.abs(max)*.05||.5:.5;}
  const ticks=numeric?Array.from({length:6},(_,i)=>{const v=min+(max-min)*i/5;return {v,label:Number((log?10**v:v).toPrecision(4)).toString()};}):categories.map((label,v)=>({v,label})).filter((_,i)=>i%Math.max(1,Math.ceil(categories.length/10))===0);
  return {position:(v:Point["x"])=>(transform(v)-min)/(max-min),ticks:ticks.map(t=>({...t,p:(t.v-min)/(max-min)})),numeric};
}
export default function Visualization({options}:{options:Options}){
  const axes=[...options.dimensions.map(d=>"dimension:"+d),...options.metrics.map(m=>"metric:"+m)];
  const [x,setX]=useState(axes.includes("dimension:bps")?"dimension:bps":axes[0]??"");
  const [y,setY]=useState(axes.includes("metric:range_normalized_mse")?"metric:range_normalized_mse":axes.find(a=>a.startsWith("metric:"))??"");
  const [samples,setSamples]=useState(options.samples);
  const [stage,setStage]=useState(options.stages.includes("reconstruction")?"reconstruction":"");
  const [ratio,setRatio]=useState("");
  const [metric,setMetric]=useState(options.metrics[0]??"");
  const [logX,setLogX]=useState(false),[logY,setLogY]=useState(true);
  const [lines,setLines]=useState(false);
  const [points,setPoints]=useState<Point[]>([]),[omitted,setOmitted]=useState(0);
  const [error,setError]=useState(""),[loading,setLoading]=useState(false);
  const [hover,setHover]=useState<Point|null>(null);
  const svg=useRef<SVGSVGElement>(null);
  const query=new URLSearchParams({x,y,stage,ratio,metric});
  samples.forEach(s=>query.append("sample",s));
  const queryString=query.toString();
  useEffect(()=>{
    const abort=new AbortController();setHover(null);setPoints([]);setOmitted(0);setError("");
    if(!samples.length||!x||!y){setLoading(false);return;}
    setLoading(true);
    fetch("/api/visualizations/data?"+queryString,{signal:abort.signal})
      .then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.error??"Query failed");return data;})
      .then(data=>{if(!abort.signal.aborted){setPoints(data.points);setOmitted(data.omitted);setLoading(false);}})
      .catch(e=>{if(!abort.signal.aborted){setError(String(e.message));setLoading(false);}});
    return ()=>abort.abort();
  },[queryString,samples.length,x,y]);
  const plotted=useMemo(()=>points.filter(p=>(!logX||typeof p.x!=="number"||p.x>0)&&(!logY||typeof p.y!=="number"||p.y>0)),[points,logX,logY]);
  const cx=coordinate(plotted.map(p=>p.x),logX),cy=coordinate(plotted.map(p=>p.y),logY);
  const left=100,right=940,top=24,bottom=420;
  const px=(p:Point)=>left+cx.position(p.x)*(right-left),py=(p:Point)=>bottom-cy.position(p.y)*(bottom-top);
  const color=(s:string)=>colors[options.samples.indexOf(s)%colors.length]??colors[0];
  const series=new Map<string,Point[]>();
  for(const p of plotted){
    // Separate runs and experimental conditions. Rate coordinates vary together.
    const dims={...p.dimensions};
    for(const a of [x,y]){delete dims[name(a)];if(["bps","actual_ratio","requested_ratio"].includes(name(a)))for(const k of ["bps","actual_ratio","requested_ratio"])delete dims[k];}
    const key=JSON.stringify([p.sample,p.run,Object.entries(dims).sort(([a],[b])=>a.localeCompare(b))]);
    const group=series.get(key)??[];group.push(p);series.set(key,group);
  }
  const csv=()=>{const cell=(v:unknown)=>{let s=String(v??"");if(typeof v==="string"&&/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
    download([["x:"+x,"y:"+y,"sample","run_id","observation_id","dimensions"].map(cell).join(","),...plotted.map(p=>[p.x,p.y,p.sample,p.run,p.id,JSON.stringify(p.dimensions)].map(cell).join(","))].join("\n"),"text/csv","observations.csv");};
  const exportSvg=()=>{if(!svg.current)return;const copy=svg.current.cloneNode(true) as SVGSVGElement;copy.setAttribute("xmlns","http://www.w3.org/2000/svg");copy.setAttribute("width","960");copy.setAttribute("height","490");download(new XMLSerializer().serializeToString(copy),"image/svg+xml","observations.svg");};
  const axisSelect=(value:string,change:(v:string)=>void)=><select value={value} onChange={e=>change(e.target.value)}><optgroup label="Dimensions">{options.dimensions.map(d=><option key={d} value={"dimension:"+d}>{d}</option>)}</optgroup><optgroup label="Metrics">{options.metrics.map(m=><option key={m} value={"metric:"+m}>{m}</option>)}</optgroup></select>;
  return <section style={{marginBottom:32}}>
    <h2>Visualization</h2>
    <div style={{display:"flex",flexWrap:"wrap",gap:12,alignItems:"center"}}>
      <label>X axis {axisSelect(x,setX)}</label><label>Y axis {axisSelect(y,setY)}</label>
      {x.startsWith("dimension:")&&y.startsWith("dimension:")&&<label>Source metric <select value={metric} onChange={e=>setMetric(e.target.value)}>{options.metrics.map(m=><option key={m}>{m}</option>)}</select></label>}
      <details style={{position:"relative"}}><summary>Samples ({samples.length}/{options.samples.length})</summary>
        <div style={{padding:8,border:"1px solid currentColor",maxHeight:220,overflow:"auto"}}>
          <button type="button" onClick={()=>setSamples(options.samples)}>All</button>{" "}<button type="button" onClick={()=>setSamples([])}>Clear</button>
          {options.samples.map(s=><label key={s} style={{display:"block"}}><input type="checkbox" checked={samples.includes(s)} onChange={e=>setSamples(old=>e.target.checked?[...old,s]:old.filter(v=>v!==s))}/> {s}</label>)}
        </div></details>
      <label>Stage <select value={stage} onChange={e=>setStage(e.target.value)}><option value="">All</option>{options.stages.map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Ratio <select value={ratio} onChange={e=>setRatio(e.target.value)}><option value="">All</option>{options.ratios.map(r=><option key={r}>{r}</option>)}</select></label>
      <label><input type="checkbox" checked={logX} onChange={e=>setLogX(e.target.checked)}/> Log X</label>
      <label><input type="checkbox" checked={logY} onChange={e=>setLogY(e.target.checked)}/> Log Y</label>
      <label><input type="checkbox" checked={lines} onChange={e=>setLines(e.target.checked)}/> Connect points</label>
    </div>
    {loading?<p>Loading observations…</p>:error?<p role="alert">{error}</p>:!plotted.length?<p>No plottable observations. Check axes, samples, filters and log scales.</p>:<>
      <p>{plotted.length.toLocaleString()} points · {omitted} unmatched/missing · {points.length-plotted.length} excluded by log scale</p>
      <svg ref={svg} viewBox="0 0 960 490" style={{width:"100%",height:"auto",background:"#fff",color:"#222"}} xmlns="http://www.w3.org/2000/svg"
        onPointerMove={e=>{const rect=e.currentTarget.getBoundingClientRect();const xx=(e.clientX-rect.left)*960/rect.width,yy=(e.clientY-rect.top)*490/rect.height;let best:Point|null=null,d=100;for(const p of plotted){const q=(px(p)-xx)**2+(py(p)-yy)**2;if(q<d){best=p;d=q;}}setHover(best);}} onPointerLeave={()=>setHover(null)}>
        <rect width="960" height="490" fill="white"/>
        {cx.ticks.map(t=><g key={t.v}><line x1={left+t.p*(right-left)} x2={left+t.p*(right-left)} y1={top} y2={bottom} stroke="#ddd"/><text x={left+t.p*(right-left)} y={bottom+18} textAnchor="middle" fontSize="11" fill="#222">{t.label}</text></g>)}
        {cy.ticks.map(t=><g key={t.v}><line x1={left} x2={right} y1={bottom-t.p*(bottom-top)} y2={bottom-t.p*(bottom-top)} stroke="#ddd"/><text x={left-8} y={bottom-t.p*(bottom-top)+4} textAnchor="end" fontSize="11" fill="#222">{t.label}</text></g>)}
        <path d={`M${left} ${top}V${bottom}H${right}`} fill="none" stroke="#222"/>
        <text x={(left+right)/2} y="465" textAnchor="middle" fill="#222">{name(x)}{logX&&cx.numeric?" (log)":""}</text>
        <text transform="translate(18 222) rotate(-90)" textAnchor="middle" fill="#222">{name(y)}{logY&&cy.numeric?" (log)":""}</text>
        {Array.from(series.entries()).map(([key,group])=>{
          const ordered=[...group].sort((a,b)=>px(a)-px(b));const unique=new Set(group.map(p=>p.x)).size===group.length;
          return <g key={key} stroke={color(group[0].sample)} fill="none">
            {lines&&unique&&cx.numeric&&<polyline points={ordered.map(p=>px(p)+","+py(p)).join(" ")} strokeWidth="1.5"/>}
            <path d={group.map(p=>`M${px(p).toFixed(2)} ${py(p).toFixed(2)}h0.01`).join(" ")} strokeWidth="4" strokeLinecap="round" opacity=".8"/>
          </g>;
        })}
        {hover&&<circle cx={px(hover)} cy={py(hover)} r="6" fill="none" stroke="#222"/>}
      </svg>
      <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>{options.samples.filter(s=>plotted.some(p=>p.sample===s)).map(s=><span key={s}><span style={{color:color(s)}}>●</span> {s}</span>)}</div>
      <p style={{minHeight:24}}>{hover?`${hover.sample} · ${name(x)}=${hover.x} · ${name(y)}=${hover.y} · ${hover.run}`:"Hover over a point for its value and run."}</p>
      <button onClick={csv}>Export CSV</button>{" "}<button onClick={exportSvg}>Export SVG</button>
    </>}
  </section>;
}
