import {db} from "@/lib/db";
import {experiments,matchesStudy} from "@/lib/experiment-catalogue";
import {ReportDetails} from "@/components/report-details";
export const dynamic="force-dynamic";
export default async function ExperimentsPage(){
 const studies=await db.researchStudy.findMany({select:{id:true,metadata:true},orderBy:{importedAt:"desc"}});
 return <><div className="page-header"><div><div className="eyebrow">Scientific programme</div><h1>Experiments</h1><p className="muted">Fixed experiment definitions, versioned reports and stored results.</p></div><a href="/results">All results →</a></div>
 <div className="experiment-register">{experiments.map(e=>{
 const results=studies.filter(s=>matchesStudy(e,s));
 return <details className="experiment-item" key={e.id} id={e.id}>
 <summary className="experiment-item-heading"><span className="folio-label">{e.id}</span><span><strong>{e.title}</strong><small>{e.question}</small></span><span>{results.length} stored studies</span></summary>
 <div className="experiment-item-body"><h3>Results</h3>
 {results.length? <ul>{results.map(s=><li key={s.id}><a href={"/results?study="+encodeURIComponent(s.id)+(s.id==="historical-tomo2d"&&e.historicalTable?"&table="+e.historicalTable:"")}>{s.id}</a></li>)}</ul>:<p className="muted">No explicitly linked database study yet. <a href="/results">Browse all stored results.</a></p>}
 {!!e.runIds?.length&&<p>Recorded run references: {e.runIds.join(", ")} (availability not implied).</p>}
 {e.reports.map(d=><ReportDetails key={d.path} document={d}/>)}
 </div></details>;
 })}</div></>;
}
