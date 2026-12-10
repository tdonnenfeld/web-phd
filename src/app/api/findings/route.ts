import {NextResponse} from "next/server";
import {findingsCatalog} from "@/lib/findings-catalog";
import {repositoryRef} from "@/lib/experiment-sources";
export const dynamic="force-dynamic";
export async function GET(){
 const repos=await Promise.all(findingsCatalog.map(async group=>{
  try{return {...group,ref:await repositoryRef(group.repo),error:null};}
  catch(e){return {...group,ref:null,error:e instanceof Error?e.message:"Repository unavailable"};}
 }));
 return NextResponse.json({repos},{headers:{"Cache-Control":"private, no-store"}});
}
