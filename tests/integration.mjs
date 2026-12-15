import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {setTimeout as sleep} from "node:timers/promises";
import {execFileSync} from "node:child_process";
import {mkdtemp, readFile, writeFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import pg from "pg";

const origin=process.env.TEST_ORIGIN??"http://127.0.0.1:3100";
const auth={"Remote-User":"tester"};
const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
const marker="CI-"+randomUUID();
const dir=await mkdtemp(path.join(tmpdir(),"phd-test-"));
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
  const home = await fetch(origin+"/",{headers:auth,redirect:"manual"});
  assert.equal(home.status,307);
  assert.equal(new URL(home.headers.get("location"), origin).pathname,"/experiments");
  const journal = await fetch(origin+"/journal",{headers:auth});
  const journalHtml = await journal.text();
  assert(journalHtml.includes("December 2026"));
  assert(journalHtml.includes("September 2026"));
  assert(journalHtml.indexOf("December 2026") < journalHtml.indexOf("September 2026"));
  assert(journalHtml.includes("Retrospective journal reconstruction"));
  const oldWeek = await fetch(origin+"/journal?week=2026-W38",{headers:auth});
  const oldWeekHtml = await oldWeek.text();
  assert.equal(oldWeek.status,200);
  assert(oldWeekHtml.includes("Doctorate started 15 September"));
  assert(!oldWeekHtml.includes("Retrospective journal reconstruction"));
  const history = await fetch(origin+"/history",{headers:auth,redirect:"manual"});
  assert.equal(history.status,307);
  assert.equal(new URL(history.headers.get("location"), origin).pathname,"/journal");
  const paperTitle = "TomoPy: A Framework for the Analysis of Synchrotron Tomographic Data";
  const literature = await fetch(origin+"/literature?"+new URLSearchParams({paper:paperTitle}),{headers:auth});
  assert.equal(literature.status,200);
  const literatureHtml = await literature.text();
  assert(literatureHtml.includes("Read papers"));
  assert(literatureHtml.includes("Not read papers"));
  assert(literatureHtml.indexOf("Read papers") < literatureHtml.indexOf("Not read papers"));
  assert(literatureHtml.includes("Preprocessing, Reconstruction, Postprocessing"));
  assert(literatureHtml.includes("2014"));
  assert(!literatureHtml.includes("Lossless compression: typically"));
  const fallback = await fetch(origin+"/literature?paper=missing",{headers:auth});
  assert((await fallback.text()).includes("Lossless compression: typically"));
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
  console.log("PASS: Markdown, authentication, explicit result insertion and read-only viewer");
} finally {
  await db.query('DELETE FROM public."ResearchStudy" WHERE id = $1',[marker]);
  await db.end();
  await rm(dir,{recursive:true,force:true});
}
