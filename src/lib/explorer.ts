import {db} from "./db";

const coordinates=["bps","requested_ratio","actual_ratio","requested_bps","stage","representation","slice","rows","phase","output_stage","sample"];
const filterKeys=["stage","codec","requested_ratio","rows","representation","phase","output_stage","variant","image_kind","reference","algorithm","normalization","cor_mode","transform","method","group_size"];
const rateKeys=["bps","actual_ratio","requested_bps","requested_ratio"];
const ordered=(v:string[])=>[...new Set(v)].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
type Candidate={protocol:string;metric:string;axis:string};
type ExplorerMeta={x:string;y:string;xAxes:string[];yAxes:string[];metric:string;metrics:string[];stage:string;stages:string[];ratio:string;ratios:string[];samples:string[];filters:Record<string,string>;filterOptions:Record<string,string[]>};

async function candidates():Promise<Candidate[]> {
  const {rows}=await db.query(`
    SELECT r.metadata->>'protocol' AS protocol, o.metric, d.key AS axis
    FROM public.observations o JOIN public.scientific_runs r ON r.id=o.run_id
    CROSS JOIN LATERAL jsonb_each(o.dimensions) d
    WHERE r.metadata->>'protocol' IS NOT NULL AND d.key=ANY($1::text[])
      AND jsonb_typeof(d.value) IN ('number','string','boolean') AND d.key<>o.metric
      AND NOT (o.metric='mse' AND d.key='stage')
    GROUP BY 1,2,3 HAVING count(DISTINCT d.value)>1
  `,[coordinates]);
  return rows;
}
const encode=(c:Candidate)=>"metric:"+c.metric+":"+c.protocol;
function filtersFrom(params:URLSearchParams):Record<string,string>{
  try{const value=JSON.parse(params.get("filters")??"{}");return Object.fromEntries(filterKeys.filter(k=>typeof value?.[k]==="string"&&value[k]!=="").map(k=>[k,value[k]]));}
  catch{return {};}
}

export async function explorerMeta(params:URLSearchParams):Promise<ExplorerMeta>{
  const pairs=await candidates();
  const xAxes=coordinates.filter(k=>pairs.some(p=>p.axis===k)).map(k=>"dimension:"+k);
  const x=xAxes.includes(params.get("x")??"")?params.get("x")!:xAxes[0]??"";
  const choices=pairs.filter(p=>"dimension:"+p.axis===x);
  const preferred=["psnr_db","range_normalized_mse","entropy","slice_mse","mse","nmse_ratio","execution_time","bps","actual_ratio"];
  const yAxes=ordered(choices.map(encode)).sort((a,b)=>preferred.indexOf(a.split(":")[1])-preferred.indexOf(b.split(":")[1]));
  const y=yAxes.includes(params.get("y")??"")?params.get("y")!:yAxes[0]??"";
  const chosen=choices.find(p=>encode(p)===y);
  const empty:ExplorerMeta={x,y,xAxes,yAxes,metric:"",metrics:[],stage:"",stages:[],ratio:"",ratios:[],samples:[],filters:{},filterOptions:{}};
  if(!chosen)return empty;
  const {rows}=await db.query(`
    SELECT DISTINCT o.dimensions - ARRAY['slice','bps','actual_ratio','requested_bps','frame'] AS dimensions
    FROM public.observations o JOIN public.scientific_runs r ON r.id=o.run_id
    WHERE r.metadata->>'protocol'=$1 AND o.metric=$2 AND o.dimensions ? $3
  `,[chosen.protocol,chosen.metric,chosen.axis]);
  let available=rows.map(r=>r.dimensions as Record<string,unknown>);
  const requested=filtersFrom(params);
  const filters:Record<string,string>={},filterOptions:Record<string,string[]>={};
  for(const key of filterKeys){
    if(key===chosen.axis||(rateKeys.includes(chosen.axis)&&rateKeys.includes(key)))continue;
    const values=ordered(available.flatMap(d=>d[key]==null?[]:[String(d[key])]));
    if(values.length<2)continue;
    filterOptions[key]=values;
    const fallback=key==="stage"&&chosen.metric==="mse"?(values.includes("reconstruction")?"reconstruction":values[0]):"";
    const value=values.includes(requested[key])?requested[key]:fallback;
    if(value){filters[key]=value;available=available.filter(d=>String(d[key])===value);}
  }
  return {...empty,metric:chosen.metric,metrics:[chosen.metric],filters,filterOptions,
    samples:ordered(available.flatMap(d=>typeof d.sample==="string"?[d.sample]:[]))};
}

export async function explorerData(params:URLSearchParams){
  const meta=await explorerMeta(params);
  if(!meta.x||!meta.y||meta.x!==params.get("x")||meta.y!==params.get("y"))throw new RangeError("Choose compatible scientific axes.");
  const samples=params.getAll("sample");
  if(!samples.length||samples.some(s=>!meta.samples.includes(s)))throw new RangeError("Choose available samples.");
  const [,metric,protocol]=meta.y.split(":");
  const axis=meta.x.split(":")[1];
  const {rows}=await db.query(`
    SELECT o.id,o.run_id,o.dimensions,o.value
    FROM public.observations o JOIN public.scientific_runs r ON r.id=o.run_id
    WHERE r.metadata->>'protocol'=$1 AND o.metric=$2 AND o.dimensions ? $3
      AND o.dimensions->>'sample'=ANY($4::text[])
      AND NOT EXISTS (SELECT 1 FROM jsonb_each_text($5::jsonb) f WHERE o.dimensions->>f.key IS DISTINCT FROM f.value)
    ORDER BY o.id LIMIT 100001
  `,[protocol,metric,axis,samples,JSON.stringify(meta.filters)]);
  if(rows.length>100000)throw new RangeError("More than 100,000 observations. Narrow your filters.");
  return {points:rows.map(r=>({x:r.dimensions[axis],y:r.value,sample:r.dimensions.sample,run:r.run_id,dimensions:r.dimensions,id:String(r.id)})),omitted:0,anchor:metric};
}
