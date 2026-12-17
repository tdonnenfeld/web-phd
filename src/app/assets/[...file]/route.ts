import {readFile,realpath,stat} from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const directory=process.env.ASSETS_DIRECTORY || path.join(process.cwd(),"data","assets");
const types:Record<string,string>={
  ".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",
  ".gif":"image/gif",".avif":"image/avif",".svg":"image/svg+xml",".pdf":"application/pdf"
};
const notFound=()=>new Response("Asset not found",{status:404,headers:{"Cache-Control":"private, no-store"}});

// The proxy authenticates this route just like the journal. Only serve files
// in the dedicated read-only asset directory, never arbitrary host paths.
export async function GET(_request:Request,{params}:{params:Promise<{file:string[]}>}){
  const {file}=await params;
  if(!file?.length||file.some(part=>!part||part.startsWith(".")||/[\\/\0]/.test(part)))return notFound();
  const type=types[path.extname(file[file.length-1]).toLowerCase()];
  if(!type)return notFound();
  try{
    const root=await realpath(directory);
    const target=await realpath(path.join(root,...file));
    const relative=path.relative(root,target);
    if(!relative||relative===".."||relative.startsWith(".."+path.sep)||path.isAbsolute(relative))return notFound();
    const info=await stat(target);
    if(!info.isFile())return notFound();
    if(info.size>32*1024*1024)return new Response("Asset exceeds 32 MiB",{status:413,headers:{"Cache-Control":"private, no-store"}});
    const bytes=await readFile(target);
    return new Response(new Uint8Array(bytes),{headers:{
      "Content-Type":type,
      "Cache-Control":"private, no-store",
      "X-Content-Type-Options":"nosniff",
      "Content-Security-Policy":"sandbox; default-src 'none'; style-src 'unsafe-inline'",
      "Cross-Origin-Resource-Policy":"same-origin"
    }});
  }catch{return notFound();}
}
