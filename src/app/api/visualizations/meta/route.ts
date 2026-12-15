import {visualizationOptions} from "@/lib/visualizations";
export const dynamic="force-dynamic";
export async function GET(){
  try{return Response.json(await visualizationOptions());}
  catch(e){console.error(e);return Response.json({error:"Database unavailable"},{status:503});}
}
