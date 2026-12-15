import {timingSafeEqual} from "node:crypto";
import {ingest, InvalidObservation} from "@/lib/observations";

export const runtime = "nodejs";
export async function POST(request: Request) {
  const token=process.env.RESULTS_WRITE_TOKEN;
  const supplied=request.headers.get("authorization")??"";
  const expected="Bearer "+token;
  if(!token || Buffer.byteLength(supplied)!==Buffer.byteLength(expected) ||
     !timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))
    return Response.json({error:"Unauthorized"},{status:401});
  try {
    const reader=request.body?.getReader();
    if(!reader) return Response.json({error:"Missing body"},{status:400});
    const chunks: Uint8Array[]=[]; let size=0;
    while(true) {
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>4*1024*1024){await reader.cancel();return Response.json({error:"Body too large"},{status:413});}
      chunks.push(value);
    }
    const payload=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return Response.json(await ingest(payload));
  } catch(e) {
    if(e instanceof InvalidObservation || e instanceof SyntaxError)
      return Response.json({error:e.message},{status:400});
    console.error("Observation ingestion failed",e);
    return Response.json({error:"Database unavailable"},{status:503});
  }
}
