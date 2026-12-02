import {NextResponse} from "next/server";
import {db} from "@/lib/db";
import {readArtifact} from "@/lib/run-storage";
import {measurementRows} from "@/lib/measurement-index";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 let rows=await db.runMeasurement.findMany({where:{runId:id},orderBy:[{sample:"asc"},{ordinal:"asc"}]});
 if(!rows.length){
 const run=await db.experimentRun.findUnique({where:{id},select:{files:{where:{path:{in:["metrics.csv","summary.csv"]}}}}});
 if(!run)return NextResponse.json({error:"Run not found"},{status:404});
 const files=new Map<string,Buffer>();
 try{for(const f of run.files){if(f.digest!==null&&f.size!==null)files.set(f.path,Buffer.from(await readArtifact(f.digest,f.size)));else if(f.content!==null)files.set(f.path,Buffer.from(f.content));}}catch{return NextResponse.json({error:"Artifact unavailable"},{status:503});}
 const data=measurementRows(files);
 if(!data.length)return NextResponse.json({error:"No supported numerical measurements"},{status:422});
 await db.runMeasurement.createMany({data:data.map(r=>({...r,runId:id})),skipDuplicates:true});
 rows=await db.runMeasurement.findMany({where:{runId:id},orderBy:[{sample:"asc"},{ordinal:"asc"}]});
 }
 const groups=new Map<string,{stage:string;ratio:number|null;bps:number;mse:number;normalized_mse:number|null}[]>();
 for(const r of rows){const group=groups.get(r.sample)??[];group.push({stage:r.stage,ratio:r.ratio,bps:r.bps,mse:r.mse,normalized_mse:r.normalized_mse});groups.set(r.sample,group);}
 return NextResponse.json([...groups].map(([label,rows])=>({label,rows})),{headers:{"Cache-Control":"private, no-store"}});
}
