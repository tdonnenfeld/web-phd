import {open,realpath} from "node:fs/promises";
import {constants} from "node:fs";
import {join} from "node:path";
import {NextResponse} from "next/server";
import {db} from "@/lib/db";
import {readArtifact} from "@/lib/run-storage";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const path=new URL(request.url).searchParams.get("path")??"";
 const study=await db.researchStudy.findUnique({where:{id},select:{metadata:true}});
 const m=study?.metadata as {images?:Record<string,{digest?:string;local?:boolean;size:number}>}|null;
 if(!/^previews\/(axial|coronal|sagittal)_\d+_(global|percentile)\.png$/.test(path)&&!/^examples\/sample_\d+\/[a-z_]+_(?:reference|(?:ratio|error)_\d+(?:\.\d+)?)\.png$/.test(path)&&!/^figures\/[a-z_]+\.png$/.test(path)||!m?.images||!Object.hasOwn(m.images,path))return NextResponse.json({error:"Image not found"},{status:404});
 try{const a=m.images[path];let data:Buffer;
 if(a.local){const root=process.env.PHD_RESULTS_DIR;if(!root||!/^(?:(?:calibrated-)?propagation-\d+-\d+|volume-analysis-\d+)$/.test(id))throw Error("Invalid local study");const base=await realpath(root);const file=join(base,id,"study",path);if(await realpath(file)!==file)throw Error("Unexpected image path");const h=await open(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);try{const stat=await h.stat();if(!stat.isFile()||stat.size!==a.size||stat.size>12*1024*1024)throw Error("Invalid image size");data=await h.readFile();if(!data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error("Invalid PNG");}finally{await h.close();}}else{data=await readArtifact(a.digest??"",a.size);}return new Response(new Uint8Array(data),{headers:{"Content-Type":"image/png","Cache-Control":"private, max-age=3600","X-Content-Type-Options":"nosniff"}});}catch{return NextResponse.json({error:"Image unavailable"},{status:404});}
}
