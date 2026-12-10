"use client";
import {useEffect,useState} from "react";
import ReactMarkdown from "react-markdown";
import {LoadingList,LoadingImage} from "@/components/loading";
export type Experiment={id:string;title:string;description:string;sourceType:string;repository:string|null;sourcePath:string;sourceRef:string|null;createdAt:string};
export function sourceLink(e:Experiment):string|undefined{
  if(e.sourceType==="github"&&e.repository&&e.sourceRef)return `https://github.com/${e.repository}/blob/${e.sourceRef}/${e.sourcePath.split("/").map(encodeURIComponent).join("/")}`;
  return undefined;
}
function assetPath(e:Experiment,raw:string){
  if(!e.repository||!e.sourceRef||!raw||/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(raw))return null;
  const base=e.sourcePath.split("/").slice(0,-1);
  const clean=decodeURIComponent(raw.split(/[?#]/)[0]||"");
  for(const part of clean.split("/")){
    if(part==="..")base.pop();
    else if(part!==".")base.push(part);
  }
  const file=base.join("/");
  if(!file||base.some(x=>!x||x===".."||x.startsWith(".")))return null;
  return file;
}
function sourceAsset(e:Experiment,src:string):string|null{
  try{
    const file=assetPath(e,src);
    if(!file||!/^.*\.(png|jpe?g|webp)$/i.test(file))return null;
    return "/api/experiment-sources/asset?"+new URLSearchParams({repo:e.repository!,ref:e.sourceRef!,path:file}).toString();
  }catch{return null;}
}
export function Report({experiment}:{experiment:Experiment}){
  const [content,setContent]=useState<string|null>(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    let live=true;
    const q=experiment.sourceType==="github"
      ?new URLSearchParams({type:"github",repo:experiment.repository||"",path:experiment.sourcePath,ref:experiment.sourceRef||""})
      :new URLSearchParams({type:"obsidian",id:experiment.sourcePath});
    fetch("/api/experiment-sources/content?"+q,{cache:"no-store"}).then(async r=>{
      const j=await r.json();if(!r.ok)throw Error(j.error??"Source unavailable");if(live){setContent(j.content);setError("");}
    }).catch(e=>{if(live)setError(String(e));});
    return ()=>{live=false;};
  },[experiment.id,experiment.sourceType,experiment.repository,experiment.sourcePath,experiment.sourceRef]);
  return <div className="experiment-report">
    {error&&<p className="error">{error}</p>}
    {content===null&&!error&&<LoadingList label="Loading source report…" rows={2}/>}
    {content!==null&&<div className="markdown">
      <ReactMarkdown components={{
        img:({src,alt})=>{
          const url=experiment.sourceType==="github"?sourceAsset(experiment,String(src??"")):null;
          return url?<LoadingImage key={url} src={url} alt={alt??"Experiment figure"}/>:<span className="muted">Figure: {String(alt||src||"unavailable")}</span>;
        },
        a:({href,children})=>{
          let url=href||"";
          if(experiment.sourceType==="github"&&url&&!/^https?:\/\//i.test(url)){
            const file=assetPath(experiment,url);
            url=file?`https://github.com/${experiment.repository}/blob/${experiment.sourceRef}/${file.split("/").map(encodeURIComponent).join("/")}`:"";
          }
          if(!/^https:\/\//i.test(url))return <span>{children}</span>;
          return <a href={url} target="_blank" rel="noopener noreferrer">{children}</a>;
        },
      }}>{content}</ReactMarkdown>
    </div>}
  </div>;
}

