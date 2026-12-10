import {NextResponse} from "next/server";
import {experiments} from "@/lib/experiment-catalogue";
export const dynamic="force-dynamic";
export async function GET(){return NextResponse.json({experiments},{headers:{"Cache-Control":"private, no-store"}});}
