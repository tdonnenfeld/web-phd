import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {setTimeout as sleep} from "node:timers/promises";
import {execFileSync} from "node:child_process";
import {mkdtemp, readFile, writeFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {PrismaClient} from "@prisma/client";

const origin=process.env.TEST_ORIGIN??"http://127.0.0.1:3100";
const auth={"Remote-User":"tester"};
const db=new PrismaClient();
const marker="CI-"+randomUUID();
const dir=await mkdtemp(path.join(tmpdir(),"phd-test-"));
let journal, paper;
function run(script,...args){
  return execFileSync(process.execPath,["scripts/"+script,...args],{encoding:"utf8"});
}
try {
  for(let i=0;i<60;i++){
    try {if((await fetch(origin+"/")).status===401)break;}catch{}
    await sleep(1000);
  }
  for(const route of ["/","/journal","/literature","/history","/repositories","/results"]){
    assert.equal((await fetch(origin+route)).status,401);
    assert.equal((await fetch(origin+route,{headers:auth})).status,200);
  }
  for(const [study,title] of [["S01","Data characterization"],["S02","Raw projection compression"],["S03","Error propagation"],["S04","Methodology validation"]]){
    const response=await fetch(origin+"/experiments?study="+study,{headers:auth});
    assert.equal(response.status,200);
    const html=await response.text();
    assert(html.includes(title)&&html.includes("How to run"));
  }
  journal=await db.journalEntry.create({data:{date:new Date("2026-11-18"),title:marker,content:"Original hypothesis"}});
  paper=await db.literaturePaper.create({data:{paper:marker,notes:"Line one\nLine two"}});
  const output=path.join(dir,"export");
  run("export-notes.mjs",output);
  const records=JSON.parse(await readFile(path.join(output,"original-records.json"),"utf8"));
  assert(records.journal.some(e=>e.id===journal.id&&e.content==="Original hypothesis"));
  assert(records.literature.some(e=>e.id===paper.id&&e.notes==="Line one\nLine two"));
  assert((await readFile(path.join(output,"journal.md"),"utf8")).includes(marker));
  assert((await readFile(path.join(output,"literature.md"),"utf8")).includes(marker));
  const result=path.join(dir,"result.json");
  await writeFile(result,JSON.stringify({id:marker,metadata:{test:true},tables:{metrics:[{ratio:4,mse:0.123}]}}));
  run("results.mjs","add",result);
  assert.throws(()=>run("results.mjs","add",result));
  assert.equal(JSON.parse(run("results.mjs","show",marker)).tables.metrics[0].mse,0.123);
  const page=await fetch(origin+"/results?study="+encodeURIComponent(marker),{headers:auth});
  assert.equal(page.status,200);
  assert((await page.text()).includes("0.123"));
  for(const route of ["/api/studies","/api/journal","/api/literature"]){
    assert.equal((await fetch(origin+route,{headers:auth})).status,404);
  }
  console.log("PASS: Markdown, authentication, private export, explicit result insertion and read-only viewer");
} finally {
  await db.researchStudy.deleteMany({where:{id:marker}});
  if(journal)await db.journalEntry.delete({where:{id:journal.id}});
  if(paper)await db.literaturePaper.delete({where:{id:paper.id}});
  await db.$disconnect();
  await rm(dir,{recursive:true,force:true});
}
