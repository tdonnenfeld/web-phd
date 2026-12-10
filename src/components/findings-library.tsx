"use client";
import {useState} from "react";
import {Report,sourceLink,type Experiment} from "@/components/experiment-report";
type Group={repo:string;historical:boolean;ref:string|null;error:string|null;documents:{path:string;title:string}[]};

export function FindingsLibrary(){
 const [groups,setGroups]=useState<Group[]>([]),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[selected,setSelected]=useState("");
 async function refresh(){
  setBusy(true);setError("");
  try{
   const response=await fetch("/api/findings",{cache:"no-store",signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw Error("Findings unavailable");
   const result=await response.json();setGroups(result.repos);setLoaded(true);
  }catch(e){setError(String(e));}finally{setBusy(false);}
 }
 const entries=groups.flatMap(g=>g.ref?g.documents.map(d=>({
  id:g.repo+":"+d.path,title:d.title,description:"",sourceType:"github",repository:g.repo,sourcePath:d.path,sourceRef:g.ref,createdAt:"",
 } satisfies Experiment)):[]);
 const active=entries.find(x=>x.id===selected)??entries[0];
 return <section className="panel spaced">
  <h2>Repository findings</h2>
  <p className="muted">Read the committed scientific reports directly. Each refresh resolves the current main revision; historical repositories are labelled separately. Registered experiments keep their original pinned revisions.</p>
  <button className="button" disabled={busy} onClick={()=>void refresh()}>{busy?"Loading findings…":loaded?"Refresh Git revisions":"Browse repository findings"}</button>
  {error&&<p role="alert">{error}</p>}
  {groups.filter(g=>g.error).map(g=><p className="muted" key={g.repo}>{g.repo}: {g.error}</p>)}
  {active&&<><label className="field">Scientific document<select value={active.id} onChange={e=>setSelected(e.target.value)}>
   {groups.filter(g=>g.ref).map(g=><optgroup key={g.repo} label={g.repo+(g.historical?" (historical)":"")}>{g.documents.map(d=><option key={d.path} value={g.repo+":"+d.path}>{d.title} — {d.path}</option>)}</optgroup>)}
  </select></label>
  <div className="toolbar"><code>{active.sourceRef?.slice(0,12)}</code><a href={sourceLink(active)} target="_blank" rel="noopener noreferrer">Open original in GitHub</a></div>
  <Report key={active.id+":"+active.sourceRef} experiment={active}/></>}
 </section>;
}
