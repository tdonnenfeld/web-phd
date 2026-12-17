import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";

test("four Markdown studies document all active launcher cases",()=>{
 const dir="src/content/experiments";
 const expected={
  S01:["characterize"],
  S02:["projection-rd","hevc"],
  S03:["propagation","padding","codec-baselines","compare"],
  S04:["centers","alba-centers","normalization","slab-convergence","endor-reference"]
 };
 assert.deepEqual(readdirSync(dir).sort(),Object.keys(expected).map(study=>study+".md"));
 for(const [study,cases] of Object.entries(expected)){
  const name=study+".md";
  const text=readFileSync(dir+"/"+name,"utf8");
  assert.match(text,/^# .+/m,name+": missing title");
  assert.match(text,/^## First results$/m,name+": missing results");
  assert.match(text,/^## How to run$/m,name+": missing launch instructions");
  assert.deepEqual([...text.matchAll(/^<Plot id="([^"]+)"\s*\/>$/gm)].map(m=>m[1]),study==="S04"?["S04.1","S04"]:[study]);
  const commands=new Set();
  for(const match of text.matchAll(/^\s*\.\/experiment\.sh\s+(S\d+)\s+(\S+)/gm)){
   assert.equal(match[1],study,name+": wrong study");
   if(match[2]==='"$case"'){
    const loop=text.match(/^\s*for case in ([\w -]+); do\s*$/m);
    assert.ok(loop,name+": missing case loop");
    for(const item of loop[1].trim().split(/\s+/))commands.add(item);
   }else commands.add(match[2]);
  }
  assert.deepEqual([...commands].sort(),[...cases].sort(),name+": launcher cases");
  assert.doesNotMatch(text,/^#{1,6}\s+E\d+[a-z]?\b/m,name+": legacy experiment heading");
 }
});

test("each literature entry references a distinct PDF filename",()=>{
 const papers=readFileSync("src/content/literature.md","utf8").split(/^## /m).slice(1);
 assert(papers.length>0);
 const names=new Set();
 for(const paper of papers){
  const fields=[...paper.matchAll(/^- \*\*PDF:\*\* (.+)$/gm)];
  assert.equal(fields.length,1,paper.split("\n")[0]);
  const name=fields[0][1].trim();
  assert.match(name,/^[a-zA-Z0-9][a-zA-Z0-9_.-]*\.pdf$/i);
  assert(!names.has(name),name+": duplicate PDF");
  names.add(name);
 }
});
