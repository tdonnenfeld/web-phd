import {readdir,open,realpath} from "node:fs/promises";
import {constants} from "node:fs";
import {join} from "node:path";
import {db} from "@/lib/db";
import {parseStudy} from "@/lib/study-metrics";
import type {Prisma} from "@prisma/client";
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
export async function syncStudies(){
 const root=process.env.PHD_RESULTS_DIR;if(!root)return [];
 const base=await realpath(root);const errors:string[]=[];
 for(const entry of await readdir(base,{withFileTypes:true})){
 if(!entry.isDirectory()||!/^(?:calibrated-)?propagation-\d+-\d+$/.test(entry.name))continue;
 if(await db.researchStudy.findUnique({where:{id:entry.name},select:{id:true}}))continue;
 try{
 const dir=join(base,entry.name,"study");if(await realpath(dir)!==dir)throw Error("Unexpected study directory");
 const metadata=JSON.parse(await read(join(dir,"study.json")));
 if(String(metadata.job)!==entry.name.split("-").at(-2))throw Error("Study job mismatch");
 const tables:Record<string,unknown>={};
 for(const name of names){const csv=await read(join(dir,name+".csv"));if(name==="metrics")parseStudy(csv);tables[name]=table(csv);}
 await db.researchStudy.upsert({where:{id:entry.name},create:{id:entry.name,metadata,tables:tables as Prisma.InputJsonValue},update:{}});
 }catch(e){errors.push(entry.name+": "+(e instanceof Error?e.message:"Import failed"));}
 }
 return errors;
}
