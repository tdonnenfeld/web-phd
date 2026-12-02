import {NextResponse} from "next/server";
import {db} from "@/lib/db";
import {readArtifact} from "@/lib/run-storage";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const path=new URL(request.url).searchParams.get("path")??"";
 const study=await db.researchStudy.findUnique({where:{id},select:{metadata:true}});
 const m=study?.metadata as {images?:Record<string,{digest:string;size:number}>}|null;
 if(!/^examples\/sample_\d+\/[a-z_]+_(?:reference|(?:ratio|error)_\d+(?:\.\d+)?)\.png$/.test(path)||!m?.images||!Object.hasOwn(m.images,path))return NextResponse.json({error:"Image not found"},{status:404});
 try{const a=m.images[path];const data=await readArtifact(a.digest,a.size);return new Response(new Uint8Array(data),{headers:{"Content-Type":"image/png","Cache-Control":"private, max-age=3600","X-Content-Type-Options":"nosniff"}});}catch{return NextResponse.json({error:"Image unavailable"},{status:404});}
}
