import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const token=process.env.PHD_ACTIONS_TOKEN;
 if(!token)return NextResponse.json({error:"Actions token not configured"},{status:503});
 const params=new URL(request.url).searchParams;
 const page=Math.max(1,Math.min(100,Number(params.get("page"))||1));
 const name=(params.get("name")??"").trim().slice(0,200);
 const query=new URLSearchParams({per_page:"100",page:String(Math.floor(page))});
 if(name)query.set("name",name);
 try{
 const r=await fetch("https://api.github.com/repos/tdonnenfeld/phd-experiments/actions/artifacts?"+query,{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!r.ok)return NextResponse.json({error:"GitHub artifact listing failed ("+r.status+")"},{status:502});
 const data=await r.json();
 return NextResponse.json({total:data.total_count,artifacts:data.artifacts.map((a:{id:number;name:string;size_in_bytes:number;expired:boolean;created_at:string;expires_at:string;workflow_run?:{id:number;head_sha:string}})=>({id:a.id,name:a.name,size:a.size_in_bytes,expired:a.expired,created:a.created_at,expires:a.expires_at,run:a.workflow_run?.id,commit:a.workflow_run?.head_sha}))},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"GitHub unavailable"},{status:502});}
}
