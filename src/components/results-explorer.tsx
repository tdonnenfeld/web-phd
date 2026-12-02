"use client";
import {useEffect,useState} from "react";
import {RDCurves} from "@/components/rd-curves";
import {PropagationComparison} from "@/components/propagation-comparison";
import {parseStudy} from "@/lib/study-metrics";
import type {Measurement} from "@/lib/compare-metrics";
type Run={id:string;label:string;experiment:string;sample:string;variant:string;method:string;commit:string;path:string};
type Series={label:string;rows:Measurement[]};
export function ResultsExplorer({runs}:{runs:Run[]}){
 const [query,setQuery]=useState("");const [sample,setSample]=useState("");const [method,setMethod]=useState("");
 const [selected,setSelected]=useState<string[]>([]);const [remote,setRemote]=useState<Series[]>([]);
 const [local,setLocal]=useState<Series[]>([]);const [localName,setLocalName]=useState("");
 const [error,setError]=useState("");const [localError,setLocalError]=useState("");const [loading,setLoading]=useState(false);
 const [ratio,setRatio]=useState("all");const [stage,setStage]=useState("all");
 const visible=runs.filter(r=>(!sample||r.sample===sample)&&(!method||r.method===method)&&Object.values(r).join(" ").toLowerCase().includes(query.toLowerCase()));
 useEffect(()=>{
 const controller=new AbortController();setRemote([]);setError("");setLoading(Boolean(selected.length));
 Promise.all(selected.map(async id=>{
 const run=runs.find(r=>r.id===id);if(!run)throw Error("Run unavailable");
 const response=await fetch("/api/runs/"+encodeURIComponent(id)+"/file?"+new URLSearchParams({path:run.path}),{signal:controller.signal});
 if(!response.ok)throw Error("Metrics unavailable: "+run.label);
 return parseStudy(await response.text()).map(s=>({label:run.sample+" / "+run.method+" / "+run.label+(s.label==="CSV"?"":" / "+s.label),rows:s.rows}));
 })).then(s=>{if(!controller.signal.aborted)setRemote(s.flat());}).catch(e=>{if(!controller.signal.aborted)setError(String(e));}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
 return ()=>controller.abort();
 },[selected,runs]);
 const all=[...remote,...local];const ratios=[...new Set(all.flatMap(s=>s.rows.flatMap(r=>r.ratio===null?[]:[r.ratio])))].sort((a,b)=>a-b);
 const stages=[...new Set(all.flatMap(s=>s.rows.map(r=>r.stage)))];
 const series=all.map(s=>({...s,rows:s.rows.filter(r=>ratio==="all"||String(r.ratio)===ratio)}));
 const rows=series.flatMap(s=>s.rows.filter(r=>stage==="all"||r.stage===stage).map(r=>({...r,label:s.label})));
 function download(){
 const quote=(s:unknown)=>'"'+String(s??"").replaceAll('"','""')+'"';
 const csv=["series,stage,requested_ratio,bps,mse,rmse,normalized_mse",...rows.map(r=>[r.label,r.stage,r.ratio,r.bps,r.mse,Math.sqrt(r.mse),r.normalized_mse].map(quote).join(","))].join("\n");
 const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download="results-selection.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <div className="spaced">
 <section className="panel"><h2>Data sources</h2><p className="muted small">Select up to six imported runs across experiments, or open a study metrics.csv (including the sample column). Local files are parsed in your browser and are not uploaded.</p>
 <div className="toolbar"><label className="field">Search<input value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="field">Sample<select value={sample} onChange={e=>setSample(e.target.value)}><option value="">All</option>{[...new Set(runs.map(r=>r.sample))].map(s=><option key={s}>{s}</option>)}</select></label><label className="field">Method<select value={method} onChange={e=>setMethod(e.target.value)}><option value="">All</option>{[...new Set(runs.map(r=>r.method))].map(s=><option key={s}>{s}</option>)}</select></label><button className="button" onClick={()=>setSelected([])}>Clear runs ({selected.length})</button></div>
 <div className="list" style={{maxHeight:280,overflowY:"auto"}}>{visible.map(r=><label className="toolbar" key={r.id}><input type="checkbox" checked={selected.includes(r.id)} disabled={!selected.includes(r.id)&&selected.length>=6} onChange={e=>setSelected(old=>e.target.checked?[...old,r.id]:old.filter(id=>id!==r.id))}/><span>{r.experiment} · {r.sample} / {r.variant} · {r.method} · {r.label} <small className="muted">{r.commit.slice(0,12)}</small></span></label>)}{!visible.length&&<p className="muted">No matching imported runs.</p>}</div>
 <label className="field spaced">Open local metrics CSV<input type="file" accept=".csv,text/csv" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;setLocalError("");try{if(f.size>5*1024*1024)throw Error("CSV exceeds 5 MiB");setLocal(parseStudy(await f.text()).map(s=>({...s,label:f.name+" / "+s.label})));setLocalName(f.name);}catch(err){setLocalError(String(err));}e.target.value="";}}}/></label>{localName&&<button className="button" onClick={()=>{setLocal([]);setLocalName("");}}>Remove {localName}</button>}
 {localError&&<p role="alert" className="error">{localError}</p>}{error&&<p role="alert" className="error">{error}</p>}{loading&&<p role="status">Loading metrics…</p>}
 </section>
 {all.length>0&&<section className="panel spaced"><h2>Interactive analysis</h2><p className="notice">Compare descriptively: runs may differ in dataset, reference range, calibration, algorithm and metric definitions. No interpolation or pooling is performed.</p><label className="field">Requested ratio<select value={ratio} onChange={e=>setRatio(e.target.value)}><option value="all">All rates</option>{ratios.map(r=><option key={r} value={r}>{r}×</option>)}</select></label>
 <RDCurves key={all.map(s=>s.label).join("|")+ratio} series={series}/><PropagationComparison key={ratio+all.map(s=>s.label).join("|")} series={series}/>
 <h3>Measurements</h3><div className="toolbar"><label className="field">Table stage<select value={stage} onChange={e=>setStage(e.target.value)}><option value="all">All stages</option>{stages.map(s=><option key={s}>{s}</option>)}</select></label><button className="button" onClick={download} disabled={!rows.length}>Export filtered CSV ({rows.length})</button></div>
 <div className="comparison-scroll" style={{maxHeight:480,overflow:"auto"}}><table className="comparison-table"><thead><tr>{["Series","Stage","Ratio","BPS","MSE","RMSE","NMSE"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.slice(0,2000).map((r,i)=><tr key={i}><td>{r.label}</td><td>{r.stage}</td><td>{r.ratio??"—"}</td><td>{r.bps.toPrecision(6)}</td><td>{r.mse.toPrecision(6)}</td><td>{Math.sqrt(r.mse).toPrecision(6)}</td><td>{r.normalized_mse?.toPrecision(6)??"—"}</td></tr>)}</tbody></table></div>{rows.length>2000&&<p>First 2000 rows shown; export includes all filtered rows.</p>}</section>}
 </div>;
}
