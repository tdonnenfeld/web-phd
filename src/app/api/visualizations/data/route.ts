import {visualizationData} from "@/lib/visualizations";
export const dynamic="force-dynamic";
export async function GET(request:Request){
  try{return Response.json(await visualizationData(new URL(request.url).searchParams));}
  catch(e){
    if(e instanceof RangeError)return Response.json({error:e.message},{status:400});
    console.error(e);return Response.json({error:"Database unavailable"},{status:503});
  }
}
