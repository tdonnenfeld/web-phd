import {NextResponse} from "next/server";
import {db} from "@/lib/db";
import {syncStudies} from "@/lib/study-import";
export const dynamic="force-dynamic";
export async function GET(){return NextResponse.json(await db.researchStudy.findMany({select:{id:true,metadata:true,importedAt:true},orderBy:{importedAt:"desc"}}));}
export async function POST(){try{return NextResponse.json({errors:await syncStudies()});}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Sync failed"},{status:503});}}
