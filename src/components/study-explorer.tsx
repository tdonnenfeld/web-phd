"use client";
import {useEffect,useState} from "react";
import {StudyImages} from "@/components/study-images";
import {ScientificPlot} from "@/components/scientific-plot";
import {RDCurves} from "@/components/rd-curves";
import type {Measurement} from "@/lib/compare-metrics";
type Row=Record<string,string|number|null>;
type Study={id:string;metadata:unknown;tables:Record<string,Row[]>};
export function StudyExplorer({initialStudy="",initialTable=""}:{initialStudy?:string;initialTable?:string}){
 const [list,setList]=useState<{id:string}[]>([]),[id,setId]=useState(initialStudy),[study,setStudy]=useState<Study|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [kind,setKind]=useState("slices"),[sample,setSample]=useState(""),[ratio,setRatio]=useState(""),[stage,setStage]=useState("Reconstruction"),[axis,setAxis]=useState("mse");
 async function loadList(){const l=await fetch("/api/studies",{signal:AbortSignal.timeout(15000),cache:"no-store"});if(!l.ok)throw Error("Study list unavailable");setList(await l.json());}
 async function sync(){setBusy(true);setError("");try{await loadList();const r=await fetch("/api/studies",{method:"POST",signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error("Discovery failed (HTTP "+r.status+")");const result=await r.json();setError((result.errors??[]).join("; "));await loadList();}catch(e){setError(String(e));}finally{setBusy(false);}}
 useEffect(()=>{void loadList().catch(e=>setError(String(e)));},[]);
 useEffect(()=>{setStudy(null);if(!id)return;const c=new AbortController();fetch("/api/studies/"+encodeURIComponent(id),{signal:c.signal}).then(async r=>{if(!r.ok)throw Error("Study unavailable");return r.json();}).then(s=>{if(!c.signal.aborted)setStudy(s);}).catch(e=>{if(!c.signal.aborted)setError(String(e));});return()=>c.abort();},[id]);
 const projection=!!study&&(/^(projection-|historical-tomo2d$)/.test(id));
 const metrics=projection?[]:study?.tables.metrics??[];
 const samples=[...new Set(metrics.map(r=>String(r.sample)))];
 const series=samples.map(label=>({label,rows:metrics.filter(r=>r.sample===label).map(r=>({stage:String(r.stage),ratio:Number(r.requested_ratio),bps:Number(r.bps),mse:Number(r.mse),normalized_mse:r.normalized_mse===null?null:Number(r.normalized_mse)} satisfies Measurement))}));
 const raw=study?.tables[kind==="ranges"?"metrics":kind]??[];
 const rows=raw.filter(r=>(!sample||String(r.sample)===sample)&&(!ratio||String(r.requested_ratio)===ratio)&&(kind!=="ranges"||r.stage===stage));
 const numeric=[...new Set(rows.flatMap(r=>Object.keys(r).filter(k=>typeof r[k]==="number")))];
 const key=numeric.includes(axis)?axis:numeric.find(k=>!["requested_ratio","slice","bps"].includes(k))??numeric[0];
 const points=rows.flatMap((r,i)=>{const v=key==="range"?Number(r.reference_max)-Number(r.reference_min):r[key];return typeof v==="number"&&Number.isFinite(v)?[{x:i,y:v,label:Object.entries(r).map(([k,v])=>k+": "+v).join(" · ")}]:[];});
 const min=Math.min(0,...points.map(p=>p.y)),max=Math.max(0,...points.map(p=>p.y));const span=max-min||1;
 return <section className="panel spaced"><h2>Study campaigns</h2><div className="toolbar"><button className="button" disabled={busy} onClick={()=>void sync()}>{busy?"Discovering…":"Discover local studies"}</button><label className="field">Study<select value={id} onChange={e=>{setId(e.target.value);setSample("");setRatio("");}}><option value="">Select study</option>{list.map(s=><option key={s.id}>{s.id}</option>)}</select></label></div>{error&&<p role="alert">{error}</p>}{study&&id.startsWith("volume-analysis-")&&<VolumeAnalysis key={id} study={study}/>}{study&&projection&&<ProjectionStudy key={id} study={study} initialTable={initialTable}/>}{study&&!projection&&!id.startsWith("volume-analysis-")&&<><RDCurves key={id} series={series}/><ScientificPlot key={id} tables={study.tables}/><StudyImages key={id} id={id} metadata={study.metadata}/><div className="toolbar"><label className="field">Analysis<select value={kind} onChange={e=>{setKind(e.target.value);setAxis(e.target.value==="ranges"?"reference_max":"mse");}}>{["slices","timings","ranges","propagation"].map(k=><option key={k}>{k}</option>)}</select></label><label className="field">Sample<select value={sample} onChange={e=>setSample(e.target.value)}><option value="">All</option>{samples.map(s=><option key={s}>{s}</option>)}</select></label><label className="field">Ratio<select value={ratio} onChange={e=>setRatio(e.target.value)}><option value="">All</option>{[...new Set(metrics.map(r=>String(r.requested_ratio)))].map(r=><option key={r}>{r}</option>)}</select></label>{kind==="ranges"&&<label className="field">Stage<select value={stage} onChange={e=>setStage(e.target.value)}>{[...new Set(metrics.map(r=>String(r.stage)))].map(s=><option key={s}>{s}</option>)}</select></label>}<label className="field">Value<select value={key??""} onChange={e=>setAxis(e.target.value)}>{numeric.map(k=><option key={k}>{k}</option>)}</select></label></div><p className="muted">Individual measurements in CSV order; filter sample and ratio to isolate a slice profile. Hover for exact row values.</p>{points.length>0&&<svg viewBox="0 0 640 250" width="100%" role="img" aria-label={kind+" "+key}><text x="5" y="15" fill="currentColor">{key}: {min.toPrecision(3)} – {max.toPrecision(3)}</text><line x1="30" x2="620" y1="225" y2="225" stroke="currentColor"/>{points.slice(0,10000).map(p=><circle key={p.x} cx={30+590*p.x/Math.max(1,rows.length-1)} cy={225-195*(p.y-min)/span} r="2" fill="#89b4fa"><title>{p.label}</title></circle>)}</svg>}<p>{rows.length} measurements{points.length>10000?" (first 10,000 plotted)":""}</p><details><summary>Study provenance</summary><pre style={{whiteSpace:"pre-wrap"}}>{JSON.stringify(study.metadata,null,2)}</pre></details></>}</section>;
}

function VolumeAnalysis({study}:{study:Study}){
 const meta=study.metadata as {source?:string;shape?:number[];images?:Record<string,unknown>};
 const paths=Object.keys(meta.images??{}).filter(p=>p.startsWith("previews/")).sort();
 const [path,setPath]=useState(paths[0]??"");
 const [metric,setMetric]=useState("mean");
 const [hist,setHist]=useState(false);
 const rows=hist?study.tables.histogram??[]:study.tables.slices??[];
 const key=hist?"count":metric;
 const pts=rows.flatMap((r,i)=>typeof r[key]==="number"?[{i,y:Number(r[key])}]:[]);
 const lo=Math.min(...pts.map(p=>p.y)),hi=Math.max(...pts.map(p=>p.y));
 return <div className="spaced"><h3>{meta.source}</h3><p>{meta.shape?.join(" × ")}</p>
 <dl>{Object.entries(study.tables.summary?.[0]??{}).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{typeof v==="number"?v.toPrecision(8):String(v)}</dd></div>)}</dl>
 <label className="field">Plot<select value={hist?"histogram":metric} onChange={e=>{setHist(e.target.value==="histogram");if(e.target.value!=="histogram")setMetric(e.target.value);}}>{["histogram",...Object.keys(study.tables.slices?.[0]??{}).filter(k=>k!=="slice")].map(k=><option key={k}>{k}</option>)}</select></label>
 {pts.length>0&&<><p>{key}: {lo.toPrecision(5)} – {hi.toPrecision(5)}; x: {hist?"intensity bins (ascending)":"slice index"}</p><svg viewBox="0 0 640 250" width="100%" role="img" aria-label={key}><polyline fill="none" stroke="currentColor" points={pts.map(p=>[20+600*p.i/Math.max(1,rows.length-1),230-210*(p.y-lo)/(hi-lo||1)].join(",")).join(" ")}/></svg></>}
 <ScientificPlot tables={study.tables}/>
 <label className="field">Preview<select value={path} onChange={e=>setPath(e.target.value)}>{paths.map(p=><option key={p}>{p}</option>)}</select></label>
 {path&&<img alt={path} style={{maxWidth:"100%"}} src={"/api/studies/"+encodeURIComponent(study.id)+"/image?path="+encodeURIComponent(path)}/>}
 <details><summary>Provenance</summary><pre style={{whiteSpace:"pre-wrap"}}>{JSON.stringify(study.metadata,null,2)}</pre></details></div>;
}

function ProjectionStudy({study,initialTable}:{study:Study;initialTable:string}){
 const meta=study.metadata as {kind?:string;study?:string;images?:Record<string,unknown>};
 const paths=Object.keys(meta.images??{});
 const [path,setPath]=useState(paths[0]??"");
 const [table,setTable]=useState(Object.hasOwn(study.tables,initialTable)?initialTable:study.tables.rd?"rd":study.tables.summary?"summary":Object.keys(study.tables)[0]);
 const rows=study.tables[table]??[];
 const columns=Object.keys(rows[0]??{});
 return <div className="spaced">
  <h3>{meta.study??meta.kind??"Projection study"}</h3>
  <p>Imported into PostgreSQL. Original scientific definitions and provenance are preserved; historical rates and current BPS are not automatically equated.</p>
  <ScientificPlot tables={study.tables}/>
  {paths.length>0&&<><label className="field">Original figure<select value={path} onChange={e=>setPath(e.target.value)}>{paths.map(p=><option key={p}>{p}</option>)}</select></label><img alt={path} style={{maxWidth:"100%"}} src={"/api/studies/"+encodeURIComponent(study.id)+"/image?path="+encodeURIComponent(path)}/></>}
  <label className="field">Database table<select value={table} onChange={e=>setTable(e.target.value)}>{Object.keys(study.tables).map(t=><option key={t}>{t}</option>)}</select></label>
  <p>{rows.length} stored rows; first {Math.min(rows.length,100)} shown.</p>
  <div style={{overflowX:"auto"}}><table><thead><tr>{columns.map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{rows.slice(0,100).map((r,i)=><tr key={i}>{columns.map(k=><td key={k}>{r[k]===null?"—":String(r[k])}</td>)}</tr>)}</tbody></table></div>
  <details><summary>Study provenance</summary><pre style={{whiteSpace:"pre-wrap"}}>{JSON.stringify(study.metadata,null,2)}</pre></details>
 </div>;
}
