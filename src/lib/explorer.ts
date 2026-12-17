import {db} from "./db";
import {metadataCache} from "./visualization-cache";

const coordinates=["bps","requested_ratio","actual_ratio","requested_bps","stage","representation","slice","rows","phase","input_stage","output_stage","sample","variant","frame"];
const dimensionFilters=["stage","codec","requested_ratio","rows","representation","phase","input_stage","output_stage","variant","image_kind","reference","algorithm","normalization","cor_mode","transform","method","group_size","codec_profile","codestream_scope","bitrate_basis","reversible","spectral_levels","mct_offset","num_iter","frames","manual_center"];
const provenanceFilters=["source","scientific_commit","run_id"];
const filterKeys=[...dimensionFilters,...provenanceFilters];
const rateKeys=["bps","actual_ratio","requested_bps","requested_ratio"];
const missing="(unspecified)";
const ordered=(v:string[])=>[...new Set(v)].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
type Candidate={protocol:string;metric:string;axis:string};
type Condition={dimensions:Record<string,unknown>;run_id:string;source:string|null;scientific_commit:string|null};
type ExplorerMeta={x:string;y:string;xAxes:string[];yAxes:string[];metric:string;metrics:string[];stage:string;stages:string[];ratio:string;ratios:string[];samples:string[];filters:Record<string,string>;filterOptions:Record<string,string[]>};
const valueOf=(condition:Condition,key:string):unknown=>key==="run_id"?condition.run_id:key==="source"?condition.source:key==="scientific_commit"?condition.scientific_commit:condition.dimensions[key];
const labelOf=(v:unknown)=>v==null?missing:String(v);

function candidates():Promise<Candidate[]> {
  return metadataCache.get("explorer:axes",async()=>{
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
  });
}
function conditionsFor(chosen:Candidate):Promise<Condition[]> {
  return metadataCache.get("explorer:conditions:"+JSON.stringify(chosen),async()=>{
    const {rows}=await db.query(`
      SELECT DISTINCT o.dimensions - ARRAY['slice','bps','actual_ratio','requested_bps','frame'] AS dimensions,
        o.run_id, COALESCE(r.metadata->>'source',r.metadata->>'machine') AS source,
        r.metadata->>'scientific_commit' AS scientific_commit
      FROM public.observations o JOIN public.scientific_runs r ON r.id=o.run_id
      WHERE r.metadata->>'protocol'=$1 AND o.metric=$2 AND o.dimensions ? $3
    `,[chosen.protocol,chosen.metric,chosen.axis]);
    return rows;
  });
}
const encode=(c:Candidate)=>"metric:"+c.metric+":"+c.protocol;
function filtersFrom(params:URLSearchParams):Record<string,string>{
  try{const value=JSON.parse(params.get("filters")??"{}");return Object.fromEntries(filterKeys.filter(k=>typeof value?.[k]==="string"&&value[k]!=="").map(k=>[k,value[k]]));}
  catch{return {};}
}

async function resolveExplorer(params:URLSearchParams){
  const pairs=await candidates();
  const xAxes=coordinates.filter(k=>pairs.some(p=>p.axis===k)).map(k=>"dimension:"+k);
  const x=xAxes.includes(params.get("x")??"")?params.get("x")!:xAxes[0]??"";
  const choices=pairs.filter(p=>"dimension:"+p.axis===x);
  const preferred=["psnr_db","range_normalized_mse","entropy","slice_mse","mse","nmse_ratio","execution_time","bps","actual_ratio"];
  const yAxes=ordered(choices.map(encode)).sort((a,b)=>preferred.indexOf(a.split(":")[1])-preferred.indexOf(b.split(":")[1]));
  const y=yAxes.includes(params.get("y")??"")?params.get("y")!:yAxes[0]??"";
  const chosen=choices.find(p=>encode(p)===y);
  const empty:ExplorerMeta={x,y,xAxes,yAxes,metric:"",metrics:[],stage:"",stages:[],ratio:"",ratios:[],samples:[],filters:{},filterOptions:{}};
  if(!chosen)return {meta:empty,chosen,conditions:[] as Condition[]};
  const all=await conditionsFor(chosen);
  const requested=filtersFrom(params);
  const filters:Record<string,string>={},filterOptions:Record<string,string[]>={};
  let available=all;
  for(const key of filterKeys){
    if(key===chosen.axis||(rateKeys.includes(chosen.axis)&&rateKeys.includes(key)))continue;
    const values=ordered(available.map(d=>labelOf(valueOf(d,key))));
    // Retain explicit selections that are now redundant; otherwise the next
    // request could silently widen the query when cascading options change.
    if(values.length<2&&!requested[key])continue;
    if(!values.length||values.every(v=>v===missing))continue;
    filterOptions[key]=values;
    const fallback=key==="stage"&&chosen.metric==="mse"?(values.includes("reconstruction")?"reconstruction":values.find(v=>v!==missing)??""):"";
    const value=values.includes(requested[key])?requested[key]:fallback;
    if(value){filters[key]=value;available=available.filter(d=>labelOf(valueOf(d,key))===value);}
  }
  const meta:ExplorerMeta={...empty,metric:chosen.metric,metrics:[chosen.metric],filters,filterOptions,
    samples:ordered(available.flatMap(d=>typeof d.dimensions.sample==="string"?[d.dimensions.sample]:[]))};
  return {meta,chosen,conditions:available};
}
export async function explorerMeta(params:URLSearchParams){
  return (await resolveExplorer(params)).meta;
}

export async function explorerData(params:URLSearchParams){
  // Cached axes and distinct conditions; no observation scan is repeated here.
  const {meta,chosen,conditions}=await resolveExplorer(params);
  if(!chosen||meta.x!==params.get("x")||meta.y!==params.get("y"))throw new RangeError("Choose compatible scientific axes.");
  if(Object.entries(filtersFrom(params)).some(([key,value])=>meta.filters[key]!==value))throw new RangeError("Filters changed; reload compatible options.");
  const samples=params.getAll("sample");
  if(!samples.length||samples.some(s=>!meta.samples.includes(s)))throw new RangeError("Choose available samples.");
  const typed:Record<string,unknown>={},text:Record<string,string>={},absent:string[]=[];
  for(const [key,value] of Object.entries(meta.filters)){
    if(provenanceFilters.includes(key))continue;
    if(value===missing){absent.push(key);continue;}
    const distinct=[...new Set(conditions.map(d=>JSON.stringify(d.dimensions[key])))];
    // Use the canonical JSON type for indexable containment. Historical
    // dimensions with mixed types keep the previous text-comparison semantics.
    if(distinct.length===1&&distinct[0]!==undefined)typed[key]=JSON.parse(distinct[0]);
    else text[key]=value;
  }
  const provenance=meta.filters;
  const {rows}=await db.query(`
    SELECT o.id,o.run_id,o.dimensions,o.value,
      COALESCE(r.metadata->>'source',r.metadata->>'machine') AS source,
      r.metadata->>'scientific_commit' AS scientific_commit
    FROM public.observations o JOIN public.scientific_runs r ON r.id=o.run_id
    WHERE r.metadata->>'protocol'=$1 AND o.metric=$2 AND o.dimensions ? $3
      AND o.dimensions->>'sample'=ANY($4::text[])
      AND o.dimensions @> $5::jsonb
      AND NOT EXISTS (SELECT 1 FROM jsonb_each_text($6::jsonb) f WHERE o.dimensions->>f.key IS DISTINCT FROM f.value)
      AND NOT EXISTS (SELECT 1 FROM unnest($7::text[]) AS missing_key(key) WHERE o.dimensions->>missing_key.key IS NOT NULL)
      AND ($8='' OR COALESCE(r.metadata->>'source',r.metadata->>'machine','(unspecified)')=$8)
      AND ($9='' OR COALESCE(r.metadata->>'scientific_commit','(unspecified)')=$9)
      AND ($10='' OR o.run_id=$10)
    ORDER BY o.id LIMIT 100001
  `,[chosen.protocol,chosen.metric,chosen.axis,samples,JSON.stringify(typed),JSON.stringify(text),absent,
    provenance.source??"",provenance.scientific_commit??"",provenance.run_id??""]);
  if(rows.length>100000)throw new RangeError("More than 100,000 observations. Narrow your filters.");
  return {points:rows.map(r=>({x:r.dimensions[chosen.axis],y:r.value,sample:r.dimensions.sample,run:r.run_id,
    dimensions:r.dimensions,id:String(r.id),provenance:{source:r.source,scientific_commit:r.scientific_commit}})),omitted:0,anchor:chosen.metric};
}
