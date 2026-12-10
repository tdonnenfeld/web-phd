"use client";
import {useEffect,useState} from "react";
import ReactMarkdown from "react-markdown";
import {LoadingImage} from "@/components/loading";
import type {Document} from "@/lib/experiment-catalogue";
function relative(path:string,raw:string){
 if(!raw||/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(raw))return null;
 try{
  const parts=path.split("/").slice(0,-1);
  for(const p of decodeURIComponent(raw.split(/[?#]/)[0]).split("/")){
   if(p===".."){if(!parts.length)return null;parts.pop();}else if(p!==".")parts.push(p);
  }
  return parts.length&&parts.every(p=>p&&!p.startsWith("."))?parts.join("/"):null;
 }catch{return null;}
}
export function GitReport({document:d}:{document:Document}){
 const [content,setContent]=useState<string|null>(null),[error,setError]=useState("");
 const base="https://github.com/"+d.repository+"/blob/"+d.ref+"/";
 const query=(path:string)=>new URLSearchParams({repo:d.repository,ref:d.ref,path}).toString();
 useEffect(()=>{
  const controller=new AbortController();
  fetch("/api/experiment-sources/content?type=github&"+query(d.path),{signal:controller.signal})
   .then(async r=>{const data=await r.json();if(!r.ok)throw Error(data.error??"Report unavailable");setContent(data.content);})
   .catch(e=>{if(!controller.signal.aborted)setError(String(e));});
  return()=>controller.abort();
 },[d.repository,d.ref,d.path]);
 return <div className="experiment-report"><p><a href={base+d.path} target="_blank" rel="noreferrer">Original Markdown · {d.ref.slice(0,12)}</a></p>
 {error?<p role="alert">{error}</p>:content===null?<p>Loading report…</p>:<div className="markdown"><ReactMarkdown components={{
 img:({src,alt})=>{const path=relative(d.path,String(src??""));return path&&/\.(png|jpe?g|webp)$/i.test(path)?<LoadingImage src={"/api/experiment-sources/asset?"+query(path)} alt={alt??""}/>:<span>{alt??"Figure unavailable"}</span>;},
 a:({href,children})=>{const raw=href??"";const path=relative(d.path,raw);const url=path?base+path+ (raw.includes("#")?"#"+raw.split("#").slice(1).join("#"):""):raw;return /^https:\/\//i.test(url)?<a href={url} target="_blank" rel="noreferrer">{children}</a>:<span>{children}</span>;}
 }}>{content}</ReactMarkdown></div>}</div>;
}
