import {StudyExplorer} from "@/components/study-explorer";
import {db} from "@/lib/db";
import {ResultsExplorer} from "@/components/results-explorer";
export const dynamic="force-dynamic";
export default async function ResultsPage({searchParams}:{searchParams:Promise<{study?:string;table?:string}>}){
 const {study,table}=await searchParams;
 const runs=await db.experimentRun.findMany({orderBy:{importedAt:"desc"},take:500,select:{id:true,runKey:true,manifest:true,experiment:{select:{title:true}},files:{select:{path:true}}}});
 const items=runs.flatMap(r=>{
 const m=r.manifest;if(!m||typeof m!=="object"||Array.isArray(m)||m.status!=="completed")return [];
 const path=["metrics.csv","summary.csv"].find(p=>r.files.some(f=>f.path===p));if(!path)return [];
 const str=(v:unknown)=>typeof v==="string"?v:"unknown";
 const p=m.parameters;const method=p&&typeof p==="object"&&!Array.isArray(p)?str(p.method):"unknown";
 return [{id:r.id,label:r.runKey,experiment:r.experiment.title,sample:str(m.dataset_id),variant:str(m.variant_id),method,commit:str(m.commit),path}];
 });
 return <><div className="page-header"><div><div className="eyebrow">Scientific analysis</div><h1>Results Explorer</h1><p className="muted">Explore numerical results already stored in the database.</p></div></div><StudyExplorer initialStudy={typeof study==="string"?study:""} initialTable={typeof table==="string"?table:""}/><ResultsExplorer runs={items}/></>;
}
