import {explorerMeta} from "@/lib/explorer";
import {compatibleVisualizationOptions,visualizationOptions} from "@/lib/visualizations";
export const dynamic="force-dynamic";
export async function GET(request:Request){
  const started=performance.now();
  try{
    const params=new URL(request.url).searchParams;
    const result=params.get("explore")==="1"?await explorerMeta(params):params.has("x")?await compatibleVisualizationOptions(params):await visualizationOptions();
    const ms=performance.now()-started;
    if(ms>200)console.info("Slow visualization metadata:",Math.round(ms),"ms");
    return Response.json(result,{headers:{"Server-Timing":`visualization;dur=${ms.toFixed(1)}`}});
  } catch(e){
    if(e instanceof RangeError)return Response.json({error:e.message},{status:400});
    console.error(e);return Response.json({error:"Database unavailable"},{status:503});
  }
}
