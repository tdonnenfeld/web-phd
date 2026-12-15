import Link from "next/link";
import {readdir,readFile} from "node:fs/promises";
import {join} from "node:path";
import {deflateRawSync} from "node:zlib";

export const dynamic = "force-dynamic";

const directory=process.env.SCHEMAS_DIRECTORY || join(process.cwd(),"data","schemas");
const title=(filename:string)=>filename.replace(/\.drawio$/i,"").replace(/[_-]+/g," ");

export default async function SchemasPage({searchParams}: {
  searchParams: Promise<{schema?:string}>;
}) {
  const {schema}=await searchParams;
  let files:string[]=[];
  let error="";
  try {
    files=(await readdir(directory,{withFileTypes:true}))
      .filter(entry=>entry.isFile()&&/\.drawio$/i.test(entry.name))
      .map(entry=>entry.name)
      .sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  } catch(e) {
    if((e as NodeJS.ErrnoException).code!=="ENOENT"){
      console.error("Schema directory unavailable",e);
      error="Schema directory unavailable.";
    }
  }
  // Resolve only files discovered in the directory, never a request-supplied path.
  const selected=files.find(file=>file===schema)??files[0];
  let viewer:string|undefined;
  if(selected) {
    try {
      const xml=await readFile(join(directory,selected),"utf8");
      const data=deflateRawSync(encodeURIComponent(xml)).toString("base64");
      const url=new URL(process.env.DRAWIO_VIEWER_URL||"https://viewer.diagrams.net/");
      url.searchParams.set("lightbox","1");
      url.searchParams.set("nav","1");
      url.searchParams.set("layers","1");
      url.searchParams.set("viewer-ui","modern");
      url.searchParams.set("title",title(selected));
      url.hash="R"+encodeURIComponent(data);
      viewer=url.toString();
    } catch(e) {
      console.error("Schema unavailable",e);
      error="Could not open this schema.";
    }
  }

  return <div className="study-layout schemas-layout">
    <aside className="study-sidebar schemas-sidebar">
      <h1>Schemas</h1>
      <nav aria-label="Draw.io schemas">
        {files.map(file=><Link key={file} href={"/schemas?"+new URLSearchParams({schema:file})}
          aria-current={file===selected?"page":undefined}>{title(file)}</Link>)}
      </nav>
      {!files.length&&!error&&<p>No Draw.io schemas yet.</p>}
    </aside>
    <section className="schema-content">
      {selected&&<h1>{title(selected)}</h1>}
      {error?<p role="alert">{error}</p>:viewer?<iframe key={selected}
        className="schema-viewer" title={title(selected)} src={viewer}
        referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin"
        allowFullScreen/>:<p>Add a .drawio file to the schema directory to display it here.</p>}
    </section>
  </div>;
}
