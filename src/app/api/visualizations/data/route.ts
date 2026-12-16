import {explorerData} from "@/lib/explorer";
import {visualizationData} from "@/lib/visualizations";
export const dynamic="force-dynamic";
export async function GET(request:Request){
  try{const params=new URL(request.url).searchParams;return Response.json(params.get("explore")==="1"?await explorerData(params):await visualizationData(params));}
  catch(e){
    if(e instanceof RangeError)return Response.json({error:e.message},{status:400});
    console.error(e);return Response.json({error:"Database unavailable"},{status:503});
  }
}
