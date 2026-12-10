import {readdir,open,realpath} from "node:fs/promises";
import {constants} from "node:fs";
import {join} from "node:path";
import {db} from "@/lib/db";
import {parseStudy} from "@/lib/study-metrics";
import type {Prisma} from "@prisma/client";
import {importProjectionStudy,projectionStudyId} from "@/lib/projection-study-import";
const names=["metrics","propagation","timings","slices"] as const;
async function read(path:string){
 const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{const s=await f.stat();if(!s.isFile()||s.size>12*1024*1024)throw Error("Invalid study file size");return await f.readFile("utf8");}finally{await f.close();}
}
export function table(csv:string){
 const [head,...lines]=csv.trim().split(/\r?\n/);const keys=head.split(",");
 if(new Set(keys).size!==keys.length||keys.some(k=>!/^\w+$/.test(k)))throw Error("Invalid CSV headers");
 return lines.filter(Boolean).map(line=>{const cells=line.split(",");if(cells.length!==keys.length)throw Error("Invalid CSV row");return Object.fromEntries(keys.map((k,i)=>{const v=cells[i];return [k,v===""?null:Number.isFinite(Number(v))?Number(v):v];}));});
}
async function importImages(dir:string){
 const images:Record<string,{local:true;size:number}>={};
 const root=join(dir,"examples");
 let samples;try{samples=await readdir(root,{withFileTypes:true});}catch(e){if((e as NodeJS.ErrnoException).code==="ENOENT")return images;throw e;}
 if(await realpath(root)!==root)throw Error("Unexpected examples directory");
 for(const sample of samples){
 if(!sample.isDirectory()||!/^sample_\d+$/.test(sample.name))continue;
 const folder=join(root,sample.name);if(await realpath(folder)!==folder)throw Error("Unexpected sample directory");
 for(const file of await readdir(folder,{withFileTypes:true})){
 if(!file.isFile()||!/^[a-z_]+_(?:reference|(?:ratio|error)_\d+(?:\.\d+)?)\.png$/.test(file.name))continue;
 const handle=await open(join(folder,file.name),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{const stat=await handle.stat();if(!stat.isFile()||stat.size>12*1024*1024)continue;
 images["examples/"+sample.name+"/"+file.name]={local:true,size:stat.size};
 }finally{await handle.close();}
 }
 }
 return images;
}
async function volumeImages(dir:string){
 const images:Record<string,{local:true;size:number}>={};
 const folder=join(dir,"previews");if(await realpath(folder)!==folder)throw Error("Unexpected preview directory");
 for(const file of await readdir(folder,{withFileTypes:true})){
 if(!file.isFile()||!/^(axial|coronal|sagittal)_\d+_(global|percentile)\.png$/.test(file.name))continue;
 const h=await open(join(folder,file.name),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{const s=await h.stat();if(s.isFile()&&s.size<=12*1024*1024)images["previews/"+file.name]={local:true,size:s.size};}finally{await h.close();}
 }
 return images;
}
export async function syncStudies(){
 const root=process.env.PHD_RESULTS_DIR;if(!root)return [];
 const base=await realpath(root);const errors:string[]=[];
 for(const entry of await readdir(base,{withFileTypes:true})){
 if(!entry.isDirectory())continue;
 if(projectionStudyId.test(entry.name)){
   try{await importProjectionStudy(base,entry.name);}catch(e){errors.push(entry.name+": "+(e instanceof Error?e.message:"Import failed"));}
   continue;
 }
 if(!/^(?:(?:calibrated-)?propagation-\d+-\d+|volume-analysis-\d+)$/.test(entry.name))continue;
 const existing=await db.researchStudy.findUnique({where:{id:entry.name},select:{metadata:true}});
 if(existing&&(existing.metadata as {localImageIndexVersion?:number})?.localImageIndexVersion===2)continue;
 try{
 const dir=join(base,entry.name,"study");if(await realpath(dir)!==dir)throw Error("Unexpected study directory");
 const metadata=JSON.parse(await read(join(dir,"study.json")));
 const volume=entry.name.startsWith("volume-analysis-");
 if(volume&&metadata.kind!=="volume-analysis")throw Error("Invalid volume analysis");
 if(String(metadata.job)!==entry.name.split("-").at(volume?-1:-2))throw Error("Study job mismatch");
 const tables:Record<string,unknown>={};
 for(const name of (volume?["summary","slices","histogram"]:names)){const csv=await read(join(dir,name+".csv"));if(name==="metrics")parseStudy(csv);tables[name]=table(csv);}
 const images=volume?await volumeImages(dir):await importImages(dir);
 const indexed={...metadata,images,localImageIndexVersion:2};
 await db.researchStudy.upsert({where:{id:entry.name},create:{id:entry.name,metadata:indexed,tables:tables as Prisma.InputJsonValue},update:{metadata:indexed,tables:tables as Prisma.InputJsonValue}});
 }catch(e){errors.push(entry.name+": "+(e instanceof Error?e.message:"Import failed"));}
 }
 return errors;
}
