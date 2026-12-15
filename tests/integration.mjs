import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {setTimeout as sleep} from "node:timers/promises";

const origin=process.env.TEST_ORIGIN??"http://127.0.0.1:3100";
const auth={"Remote-User":"tester"};
const marker="CI-smoke-"+randomUUID();
let id,literatureId;
async function call(path,{method="GET",body,authenticated=true}={}){
  const response=await fetch(origin+path,{method,headers:{...(authenticated?auth:{}),...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,redirect:"manual"});
  let result;try{result=await response.json();}catch{result=null;}
  return {status:response.status,result};
}
async function untilReady(){
  for(let i=0;i<60;i++){try{const r=await call("/api/journal",{authenticated:false});if(r.status===401)return;}catch{}await sleep(1000);}
  throw Error("Next.js did not start or private route protection failed");
}
await untilReady();
// Quartz uses relative URLs for index.css, scripts, and static/contentIndex.json.
// The browser must land on /knowledge/index.html, not bare /knowledge.
const knowledge = await fetch(origin+"/knowledge",{headers:auth,redirect:"manual"});
assert.equal(knowledge.status,307,"Quartz homepage should redirect to a folder-aware URL");
assert.equal(knowledge.headers.get("location"),"/knowledge/index.html");
console.log("PASS: Quartz canonical URL preserves relative static asset paths");
const folder = await fetch(origin+"/knowledge/PhD/",{headers:auth,redirect:"manual"});
assert.notEqual(folder.status,308,"Next.js must preserve trailing slashes for Quartz folder pages");
assert(!String(folder.headers.get("location")??"").includes("phd-quartz"),"Never expose internal Docker hostname");
console.log("PASS: Quartz folder links are not stripped of their trailing slash");
try{
  const blocked=await call("/api/journal",{authenticated:false});
  assert.equal(blocked.status,401,"Unauthenticated journal must be blocked");
  assert.equal((await call("/api/journal",{authenticated:true})).status,200,"Allowed user must read journal");
  const created=await call("/api/journal",{method:"POST",body:{date:"2026-11-18",title:marker,content:"Original hypothesis",period:"DAY"}});
  assert.equal(created.status,201,JSON.stringify(created));
  id=created.result.id;
  console.log("PASS: authenticated journal creation");
  const month=await call("/api/journal?month=2026-11");
  assert.equal(month.status,200);
  assert(month.result.some(e=>e.id===id),"Entry must persist and appear in monthly view");
  assert(!(await call("/api/journal?month=2026-12")).result.some(e=>e.id===id),"Month filter should exclude November entry");
  console.log("PASS: journal persistence and month filtering");
  const obsidian=month.result.find(e=>e.source==="obsidian"&&e.title==="Reconstruction notes");
  assert(obsidian,"Obsidian daily note must appear in the journal");
  assert.equal(obsidian.date.slice(0,10),"2026-11-20");
  assert(obsidian.content.includes("MSE improved."),"Obsidian note Markdown must be preserved");
  assert.equal(obsidian.period,"DAY");
  assert.equal((await call("/api/journal?month=2026-12")).result.filter(e=>e.source==="obsidian").length,0);
  console.log("PASS: read-only Obsidian daily note appears in journal only for its month");
  const changed=await call("/api/journal/"+id,{method:"PATCH",body:{date:"2026-11-18",title:marker+" updated",content:"Revised scientific interpretation",period:"DAY"}});
  assert.equal(changed.status,200);
  assert.equal(changed.result.content,"Revised scientific interpretation");
  console.log("PASS: journal edit");
  const csvText='Paper;Authors;Year;Journal;Image type;Notes\n"'+marker+'";"A. Example; B. Example";2026;"Journal";"Absorption CT";"Line one\nLine two; with delimiter"\n;;;;;\n';
  const imported=await call("/api/literature",{method:"POST",body:{action:"import",csv:csvText}});
  assert.equal(imported.status,200,JSON.stringify(imported));
  assert.equal(imported.result.imported,1,"CSV import should exclude empty rows");
  const importedAgain=await call("/api/literature",{method:"POST",body:{action:"import",csv:csvText}});
  assert.equal(importedAgain.status,200);
  assert.equal(importedAgain.result.imported,0,"CSV import must be idempotent");
  const literature=await call("/api/literature");assert.equal(literature.status,200);
  const literaturePaper=literature.result.papers.find(p=>p.paper===marker);
  assert(literaturePaper,"Imported literature row missing");
  literatureId=literaturePaper.id;
  assert.equal(literaturePaper.authors,"A. Example; B. Example");
  assert.equal(literaturePaper.notes,"Line one\nLine two; with delimiter");
  const changedPaper=await call("/api/literature/"+literatureId,{method:"PATCH",body:{notes:"New note\nSecond line"}});
  assert.equal(changedPaper.status,200);assert.equal(changedPaper.result.notes,"New note\nSecond line");
  const invalidPaper=await call("/api/literature/"+literatureId,{method:"PATCH",body:{id:"something else"}});
  assert.equal(invalidPaper.status,400,"Only editable columns should be accepted");
  const unauthLiterature=await call("/api/literature",{authenticated:false});
  assert.equal(unauthLiterature.status,401,"Unauthenticated bibliography must be private");
  console.log("PASS: CSV literature import, exact notes, deduplication, editing, and auth");
  for (const [study,title] of [["S01","Data characterization"],["S02","Raw projection compression"],["S03","Error propagation"],["S04","Methodology validation"]]) {
    const response=await fetch(origin+"/experiments?study="+study,{headers:auth});
    assert.equal(response.status,200);
    const html=await response.text();
    assert(html.includes(title)&&html.includes("How to run"));
  }
  assert.equal((await call("/api/studies")).status,404);
  assert.equal((await call("/api/studies",{method:"POST"})).status,404);
  console.log("PASS: Markdown studies render; old import API removed");
} finally {
  if(literatureId){const result=await call("/api/literature/"+literatureId,{method:"DELETE"});assert.equal(result.status,200);}
  if(id){const result=await call("/api/journal/"+id,{method:"DELETE"});assert.equal(result.status,200);const check=await call("/api/journal?month=2026-11");assert(!check.result.some(e=>e.id===id),"Test entry leaked");}
  console.log("PASS: journal cleanup");
}
