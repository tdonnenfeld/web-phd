"use client";
import {LoadingList,LoadingStatus} from "@/components/loading";
import {useCallback,useEffect,useState} from "react";
import {ExperimentRuns} from "@/components/experiment-runs";
import {FindingsLibrary} from "@/components/findings-library";
import {Report,sourceLink,type Experiment} from "@/components/experiment-report";
import {ArrowUpRight,Trash2} from "lucide-react";

type Repo={repo:string;ref:string|null;files:string[]};
type Note={id:string;title:string;date:string};
type Sources={repos:Repo[];notes:Note[]};


export function Experiments(){
  const [loading,setLoading]=useState(true);
  const [sourcesLoading,setSourcesLoading]=useState(true);
  const [items,setItems]=useState<Experiment[]>([]);
  const [sources,setSources]=useState<Sources>({repos:[],notes:[]});
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [creating,setCreating]=useState(false);
  const [sourceType,setSourceType]=useState<"github"|"obsidian">("github");
  const [repo,setRepo]=useState("tdonnenfeld/tomo-compression");
  const [sourcePath,setSourcePath]=useState("");
  const [note,setNote]=useState("");
  const [title,setTitle]=useState("");
  const [description,setDescription]=useState("");
  const [selected,setSelected]=useState<string|null>(null);
  const load=useCallback(async()=>{
    try{
      const r=await fetch("/api/experiments",{cache:"no-store"});
      const data=await r.json();if(!r.ok)throw Error(data.error);
      setItems(data.experiments??[]);setError("");
    }catch(e){setError(String(e));}finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();fetch("/api/experiment-sources",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Sources unavailable");return r.json();}).then(setSources).catch(e=>setError(String(e))).finally(()=>setSourcesLoading(false));},[load]);
  const currentRepo=sources.repos.find(r=>r.repo===repo);
  const validSource=sourceType==="obsidian"?Boolean(note):Boolean(currentRepo?.ref&&sourcePath);
  async function create(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError("");
    try{
      const r=await fetch("/api/experiments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title,description,sourceType,repository:sourceType==="github"?repo:undefined,sourcePath:sourceType==="github"?sourcePath:note})});
      const data=await r.json();if(!r.ok)throw Error(data.error||"Could not create experiment");
      setTitle("");setDescription("");setCreating(false);setSelected(data.id);await load();
    }catch(e){setError(String(e));}finally{setBusy(false);}
  }
  async function remove(id:string,title:string){
    if(!confirm(`Permanently delete "${title}" and all its imported runs and execution history from PhD Web? This cannot be undone. Source repositories, notes, datasets and original result files will not be deleted.`))return;
    setBusy(true);setError("");
    try{
      const r=await fetch("/api/experiments/"+encodeURIComponent(id),{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({confirm:true})});
      const data=await r.json();
      if(!r.ok)throw Error(data.error||"Could not delete experiment");
      setSelected(null);await load();
    }catch(e){setError(String(e));}finally{setBusy(false);}
  }
  return <div className="experiments-page">
    <div className="page-header"><div><div className="eyebrow">Evidence / interpretation / provenance</div><h1>Experiment register</h1><p className="muted">Documented results from your repositories and Obsidian notes. No MLflow required.</p></div><button className="button" onClick={()=>setCreating(x=>!x)}>{creating?"Close":"New experiment"}</button></div>
    {error&&<p className="error" role="alert">{error}</p>}
    {creating&&<form className="panel form" onSubmit={create}>
      <h2>Record an experiment</h2>
      {sourcesLoading&&<LoadingStatus label="Loading experiment sources…"/>}
      <div className="segmented"><button type="button" className={sourceType==="github"?"active":""} onClick={()=>setSourceType("github")}>From repository</button><button type="button" className={sourceType==="obsidian"?"active":""} onClick={()=>setSourceType("obsidian")}>From Obsidian</button></div>
      {sourceType==="github"?<div className="grid two">
        <label className="field">Repository<select value={repo} onChange={e=>{setRepo(e.target.value);setSourcePath("");}}>{sources.repos.map(r=>r.repo).map(x=><option key={x} value={x}>{x}</option>)}</select></label>
        <label className="field">Markdown report<select value={sourcePath} required onChange={e=>setSourcePath(e.target.value)}><option value="">Select committed file</option>{currentRepo?.files.map(file=><option key={file} value={file}>{file}</option>)}</select></label>
        <p className="muted small">Generated reports and PNGs must be committed to the repository to display here. Until then, you can start from its README.</p>
      </div>:<label className="field">Obsidian daily note<select value={note} required onChange={e=>setNote(e.target.value)}><option value="">Select note</option>{sources.notes.map(n=><option key={n.id} value={n.id}>{n.date} · {n.title}</option>)}</select></label>}
      <label className="field">Experiment title<input className="input" value={title} onChange={e=>setTitle(e.target.value)} required maxLength={200}/></label>
      <label className="field">Interpretation / research question<textarea className="textarea" value={description} onChange={e=>setDescription(e.target.value)} maxLength={12000} placeholder="Hypothesis, parameters, conclusions, next checks…" /></label>
      <div><button className="button" disabled={busy||!validSource||!title.trim()}>{busy?"Saving…":"Create experiment"}</button></div>
    </form>}
    <FindingsLibrary/>
    <div className="experiment-register">
      {loading&&<LoadingList label="Loading experiments…"/>}
      {!loading&&!error&&!items.length&&<div className="empty">No experiments recorded yet. Create one from a GitHub report or an Obsidian daily note.</div>}
      {items.map((e,i)=><article className="experiment-item" key={e.id}>
        <button className="experiment-item-heading" onClick={()=>setSelected(selected===e.id?null:e.id)} aria-expanded={selected===e.id}>
          <span className="folio-label">{String(i+1).padStart(2,"0")} / {e.sourceType==="github"?"CODE":"OBSIDIAN"}</span>
          <span><strong>{e.title}</strong><small>{e.sourceType==="github"?e.repository+" / "+e.sourcePath:e.sourcePath.replace(/^obsidian:/,"")}</small></span>
          <span>{selected===e.id?"−":"+"}</span>
        </button>
        {selected===e.id&&<div className="experiment-item-body">
          {e.description&&<p className="experiment-summary">{e.description}</p>}
          <div className="toolbar"><span className="muted small">Registered {new Date(e.createdAt).toLocaleDateString()}</span>{sourceLink(e)&&<a className="resource-link" href={sourceLink(e)} target="_blank" rel="noopener noreferrer">Open source <ArrowUpRight size={14}/></a>}<button className="button danger" disabled={busy} onClick={()=>void remove(e.id,e.title)}><Trash2 size={14}/> Delete experiment</button></div>
          <Report experiment={e}/>
          <ExperimentRuns key={e.id} experimentId={e.id}/>
        </div>}
      </article>)}
    </div>
  </div>;
}
