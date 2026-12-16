import {explorerMeta} from "@/lib/explorer";
import {compatibleVisualizationOptions,visualizationOptions} from "@/lib/visualizations";
export const dynamic="force-dynamic";
export async function GET(request:Request){
  try{
    const params=new URL(request.url).searchParams;
    return Response.json(params.get("explore")==="1"?await explorerMeta(params):params.has("x")?await compatibleVisualizationOptions(params):await visualizationOptions());
  } catch(e){
    if(e instanceof RangeError)return Response.json({error:e.message},{status:400});
    console.error(e);return Response.json({error:"Database unavailable"},{status:503});
  }
}
