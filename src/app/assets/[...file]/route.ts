import {readFile} from "node:fs/promises";
import path from "node:path";
import {MAX_ASSET_BYTES,resolveAsset} from "@/lib/assets";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const types:Record<string,string>={
  ".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",
  ".gif":"image/gif",".avif":"image/avif",".svg":"image/svg+xml",".pdf":"application/pdf"
};
const notFound=()=>new Response("Asset not found",{status:404,headers:{"Cache-Control":"private, no-store"}});

// The proxy authenticates this route just like the journal. Only serve files
// in the dedicated asset directories, never arbitrary host paths.
export async function GET(_request:Request,{params}:{params:Promise<{file:string[]}>}){
  const {file}=await params;
  if(!file?.length)return notFound();
  const type=types[path.extname(file[file.length-1]).toLowerCase()];
  if(!type)return notFound();
  try{
    const asset=await resolveAsset(file);
    if(!asset)return notFound();
    if(asset.size>MAX_ASSET_BYTES)return new Response("Asset exceeds 32 MiB",{status:413,headers:{"Cache-Control":"private, no-store"}});
    const bytes=await readFile(asset.target);
    return new Response(new Uint8Array(bytes),{headers:{
      "Content-Type":type,
      "Content-Length":String(bytes.length),
      "Cache-Control":"private, no-store",
      "X-Content-Type-Options":"nosniff",
      // Sandboxing blocks some browsers' native PDF viewers. Restrict PDF
      // embedding to this site, while retaining the sandbox for images/SVGs.
      "Content-Security-Policy":type==="application/pdf"?"default-src 'none'; frame-ancestors 'self'":"sandbox; default-src 'none'; style-src 'unsafe-inline'",
      ...(type==="application/pdf"?{"Content-Disposition":"inline","X-Frame-Options":"SAMEORIGIN"}:{}),
      "Cross-Origin-Resource-Policy":"same-origin"
    }});
  }catch{return notFound();}
}
