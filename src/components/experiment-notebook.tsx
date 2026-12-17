import {readFile} from "node:fs/promises";
import path from "node:path";
import {MarkdownContent} from "./markdown-page";
import Plot from "./plot";

// Only standalone Plot tags outside fenced code blocks are interpreted.
export default async function ExperimentNotebook({study}:{study:string}) {
  const markdown=await readFile(path.join(process.cwd(),"src/content/experiments",study+".md"),"utf8");
  const blocks: ({markdown:string}|{plot:string})[] = [];
  let buffer:string[]=[];
  let fence="";
  for(const line of markdown.split("\n")){
    const marker=line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if(marker){
      if(!fence)fence=marker[1];
      else if(marker[1][0]===fence[0]&&marker[1].length>=fence.length&&!marker[2].trim())fence="";
    }
    const plot=!fence&&line.match(/^<Plot id="(S0[1-4](?:\.\d+)?)"\s*\/>\s*$/);
    if(plot){
      if(buffer.join("\n").trim())blocks.push({markdown:buffer.join("\n")});
      buffer=[];
      blocks.push({plot:plot[1]});
    }else buffer.push(line);
  }
  if(buffer.join("\n").trim())blocks.push({markdown:buffer.join("\n")});
  return <>{blocks.map((block,i)=>"plot" in block?<Plot key={i} id={block.plot}/>:<MarkdownContent key={i} markdown={block.markdown}/>)}</>;
}
