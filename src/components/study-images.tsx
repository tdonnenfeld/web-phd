"use client";
import {useState} from "react";
export function StudyImages({id,metadata}:{id:string;metadata:unknown}){
 const paths=Object.keys((metadata as {images?:Record<string,unknown>}|null)?.images??{});
 const [sample,setSample]=useState(""),[stage,setStage]=useState("reconstruction"),[ratio,setRatio]=useState(""),[zoom,setZoom]=useState(1);
 const samples=[...new Set(paths.map(p=>p.split("/")[1]))];const s=samples.includes(sample)?sample:samples[0];
 const stages=paths.filter(p=>p.startsWith("examples/"+s+"/")&&p.endsWith("_reference.png")).map(p=>p.split("/")[2].replace("_reference.png",""));
 const st=stages.includes(stage)?stage:stages[0];const prefix="examples/"+s+"/"+st;
 const ratios=paths.filter(p=>p.startsWith(prefix+"_ratio_")).map(p=>p.slice((prefix+"_ratio_").length,-4));const r=ratios.includes(ratio)?ratio:ratios[0];
 if(!paths.length)return <p className="muted">No stored representative images. Reimport a compatible GitHub artifact to retrieve available previews.</p>;
 const url=(p:string)=>"/api/studies/"+encodeURIComponent(id)+"/image?"+new URLSearchParams({path:p});
 return <section className="panel spaced"><h3>Representative images</h3><div className="toolbar">{[["Sample",s,setSample,samples],["Stage / view",st,setStage,stages],["Ratio",r,setRatio,ratios]].map(([label,value,set,options])=><label className="field" key={String(label)}>{String(label)}<select value={String(value??"")} onChange={e=>(set as (v:string)=>void)(e.target.value)}>{(options as string[]).map(v=><option key={v}>{v}</option>)}</select></label>)}<label>Zoom <input type="range" min="1" max="4" step=".25" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label></div><p className="muted">Reference and candidate use the same reference-derived display window. Signed error maps show candidate minus reference; color limits are set by the exporter.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:12}}>{[["Reference",prefix+"_reference.png"],["Compressed",prefix+"_ratio_"+r+".png"],["Signed error",prefix+"_error_"+r+".png"]].map(([label,path])=><div key={label}><h4>{label}</h4>{paths.includes(path)?<div style={{overflow:"auto",maxHeight:500}}><img src={url(path)} alt={label+" "+st} style={{width:(zoom*100)+"%",maxWidth:"none",imageRendering:"pixelated"}}/></div>:<p className="muted">Not exported</p>}</div>)}</div></section>;
}
