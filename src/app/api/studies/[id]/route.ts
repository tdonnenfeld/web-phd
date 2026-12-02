import {NextResponse} from "next/server";
import {db} from "@/lib/db";
export const dynamic="force-dynamic";
export async function GET(_r:Request,{params}:{params:Promise<{id:string}>}){const {id}=await params;const study=await db.researchStudy.findUnique({where:{id}});return study?NextResponse.json(study):NextResponse.json({error:"Study not found"},{status:404});}
