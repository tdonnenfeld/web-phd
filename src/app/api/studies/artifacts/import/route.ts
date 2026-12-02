import {NextResponse} from "next/server";
import {db} from "@/lib/db";
import {unpackFiles,LOCAL_BUNDLE_LIMITS} from "@/lib/run-bundle";
import {storeArtifact} from "@/lib/run-storage";
import {table} from "@/lib/study-import";
import {parseStudy} from "@/lib/study-metrics";
import type {Prisma} from "@prisma/client";
export const runtime="nodejs";
const base="https://api.github.com/repos/tdonnenfeld/phd-experiments/actions/artifacts";
export async function POST(request:Request){
 try{
 const token=process.env.PHD_ACTIONS_TOKEN;if(!token)throw Error("Actions token not configured");
 const {id}=await request.json();if(!Number.isSafeInteger(id)||id<1)throw Error("Invalid artifact ID");
 const key="github-artifact-"+id;

 const headers={Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
 const options={headers,redirect:"manual" as const,cache:"no-store" as const,signal:AbortSignal.timeout(20000)};
 const info=await fetch(base+"/"+id,options);if(!info.ok)throw Error("Artifact metadata unavailable");
 const a=await info.json();if(a.expired||a.size_in_bytes>LOCAL_BUNDLE_LIMITS.archive)throw Error("Artifact expired or too large");
 const redirect=await fetch(base+"/"+id+"/zip",options);
 const location=redirect.headers.get("location");if(redirect.status!==302||!location)throw Error("Artifact download unavailable");
 const url=new URL(location);if(url.protocol!=="https:"||!url.hostname.endsWith(".blob.core.windows.net"))throw Error("Unexpected artifact storage host");
 const response=await fetch(url,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(60000)});
 if(!response.ok||!response.body)throw Error("Artifact download failed");
 const reader=response.body.getReader();const chunks:Buffer[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>LOCAL_BUNDLE_LIMITS.archive){await reader.cancel();throw Error("Artifact exceeds size limit");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 const files=unpackFiles(Buffer.concat(chunks),LOCAL_BUNDLE_LIMITS,true);
 const get=(name:string)=>{const f=files.get(name);if(!f)throw Error("Missing "+name);return f.toString("utf8");};
 const metadata=JSON.parse(get("study.json"));
 if(!a.workflow_run?.id||String(metadata.job)!==String(a.workflow_run.id))throw Error("Study workflow ID mismatch");
 const tables:Record<string,unknown>={};
 for(const name of ["metrics","propagation","timings","slices"]){const csv=get(name+".csv");if(name==="metrics")parseStudy(csv);tables[name]=table(csv);}
 const images:Record<string,{digest:string;size:number}>={};
 for(const [path,data] of files)if(path.endsWith(".png"))images[path]=await storeArtifact(data);
 const provenance={...metadata,images,github:{artifactId:id,name:a.name,runId:a.workflow_run.id,headSha:a.workflow_run.head_sha}};
 await db.researchStudy.upsert({where:{id:key},create:{id:key,metadata:provenance,tables:tables as Prisma.InputJsonValue},update:{metadata:provenance,tables:tables as Prisma.InputJsonValue}});
 return NextResponse.json({id:key});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Import failed"},{status:400});}
}
