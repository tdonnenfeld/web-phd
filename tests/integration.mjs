import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {mkdir,mkdtemp,readFile,writeFile,symlink,rm} from "node:fs/promises";
import path from "node:path";
import {setTimeout as sleep} from "node:timers/promises";
import pg from "pg";
import {testLiterature} from "./literature.mjs";

const origin=process.env.TEST_ORIGIN??"http://127.0.0.1:3100";
const auth={"Remote-User":"tester"};
const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
const marker="CI-"+randomUUID();
try {
  for(let i=0;i<60;i++){
    try {if((await fetch(origin+"/")).status===401)break;}catch{}
    await sleep(1000);
  }
  for(const route of ["/","/journal","/literature","/history","/repositories","/data","/schemas","/results"]){
    assert.equal((await fetch(origin+route)).status,401);
    assert.equal((await fetch(origin+route,{headers:auth})).status,200);
  }
  for(const study of ["S01","S02","S03","S04"]){
    const title=(await readFile(`src/content/experiments/${study}.md`,"utf8")).match(/^# (.+)$/m)?.[1];
    assert.ok(title,study+": missing title");
    const response=await fetch(origin+"/experiments?study="+study,{headers:auth});
    assert.equal(response.status,200);
    const html=await response.text();
    assert(html.includes(title)&&html.includes("How to run"),study+": missing notebook content");
  }
  const home = await fetch(origin+"/",{headers:auth,redirect:"manual"});
  assert.equal(home.status,307);
  assert.equal(new URL(home.headers.get("location"), origin).pathname,"/experiments");
  const journal = await fetch(origin+"/journal",{headers:auth});
  const journalHtml = await journal.text();
  assert(journalHtml.includes("December 2026"));
  assert(journalHtml.includes("September 2026"));
  assert(journalHtml.indexOf("December 2026") < journalHtml.indexOf("September 2026"));
  const weeklyIds=[...(await readFile("src/content/journal.md","utf8")).matchAll(/^## (\d{4}-W\d{2})\b/gm)].map(match=>match[1]).sort();
  assert(journalHtml.includes("<h1>"+weeklyIds.at(-1)+" "));
  // Versioned assets: exercise the route, bytes and journal image rendering.
  const assetsRoot=path.join(process.cwd(),"src","content","assets");
  await mkdir(assetsRoot,{recursive:true});
  const fixture=await mkdtemp(path.join(assetsRoot,"ci-"));
  const assetUrl="/assets/"+path.basename(fixture)+"/figure.png";
  const journalPath="src/content/journal.md";
  const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZsAAAAASUVORK5CYII=","base64");
  try{
    await writeFile(path.join(fixture,"figure.png"),png);
    await writeFile(path.join(fixture,"secret.txt"),"not an asset");
    await symlink(path.resolve(journalPath),path.join(fixture,"outside.png"));
    assert.equal((await fetch(origin+assetUrl)).status,401);
    const image=await fetch(origin+assetUrl,{headers:auth});
    assert.equal(image.status,200);
    assert.equal(image.headers.get("content-type"),"image/png");
    assert.equal(image.headers.get("cache-control"),"private, no-store");
    assert.deepEqual(Buffer.from(await image.arrayBuffer()),png);
    for(const name of ["missing.png","secret.txt","outside.png"]){
      assert.equal((await fetch(origin+assetUrl.replace("figure.png",name),{headers:auth})).status,404);
    }
  }finally{
    await rm(fixture,{recursive:true,force:true});
  }
  // Every committed asset is reachable and byte-identical.
  for(const name of ["Kakadu_KakaduMCT_HEVC_rd.png","PCO_EDGE_tomography_data_0000.png","PCO_EDGE_tomography_data_0000_normalized.png","TwoNumericAnalyzer-columns_bpppc__psnr_bps-line-groupby__family_label.pdf","comparison_kakadu_grok.png","dataset_overview.png","rd_comparison.png"]){
    const url="/assets/"+encodeURIComponent(name);
    assert.equal((await fetch(origin+url)).status,401);
    const response=await fetch(origin+url,{headers:auth});
    assert.equal(response.status,200,name);
    assert.equal(response.headers.get("content-type"),name.endsWith(".pdf")?"application/pdf":"image/png");
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(path.join(assetsRoot,name)),name);
  }
  for(const [week,files] of [
    ["2026-W02",["PCO_EDGE_tomography_data_0000.png","PCO_EDGE_tomography_data_0000_normalized.png"]],
    ["2026-W03",["dataset_overview.png"]],
    ["2026-W06",["rd_comparison.png"]],
    ["2026-W07",["Kakadu_KakaduMCT_HEVC_rd.png"]]
  ]){
    const response=await fetch(origin+"/journal?week="+week,{headers:auth});
    assert.equal(response.status,200);
    const html=await response.text();
    for(const file of files)assert(html.includes((week==="2026-W07"?'href':'src')+'="/assets/'+file+'"'),week+": "+file);
  }
  const oldWeek = await fetch(origin+"/journal?week=2026-W01",{headers:auth});
  const oldWeekHtml = await oldWeek.text();
  assert.equal(oldWeek.status,200);
  assert(oldWeekHtml.includes("Started on 15 September"));
  assert(oldWeekHtml.includes("<h1>2026-W01 "));
  assert(!oldWeekHtml.includes("<h1>"+weeklyIds.at(-1)+" "));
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
  await testLiterature(origin,auth);
  const payload={run_id:marker,metadata:{test:true,protocol:"full_compression"},observations:[{
    metric:"range_normalized_mse",value:0.123,
    dimensions:{sample:"sample_0002",stage:"reconstruction",variant:"full",reference:"test"}
  }]};
  const post=(body,token=process.env.RESULTS_WRITE_TOKEN)=>fetch(origin+"/api/observations",{
    method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify(body)
  });
  assert.equal((await post(payload,"wrong")).status,401);
  let response=await post(payload);
  assert.equal(response.status,200);
  assert.equal((await response.json()).inserted,1);
  response=await post(payload);
  assert.equal(response.status,200);
  assert.equal((await response.json()).inserted,0);
  assert.equal((await post({...payload,observations:[{...payload.observations[0],value:9}]})).status,400);
  assert.equal((await post({...payload,observations:[{...payload.observations[0],dimensions:{sample:"sample_0002"}}]})).status,400);
  const second={...payload,run_id:marker+"-second",observations:[{...payload.observations[0],dimensions:{...payload.observations[0].dimensions,sample:"sample_0003"}}]};
  assert.equal((await post(second)).status,200);
  const scoped=new URLSearchParams({study:"S03",sample:"sample_0002"});
  const scopedResponse=await fetch(origin+"/api/visualizations/data?"+scoped,{headers:auth});
  assert.equal(scopedResponse.status,200);
  assert((await scopedResponse.json()).points.some(p=>p.run===marker&&p.x==="reconstruction"&&p.y===0.123));
  assert.equal((await fetch(origin+"/api/visualizations/data?study=unknown",{headers:auth})).status,400);
  const studyPage=await fetch(origin+"/experiments?study=S03",{headers:auth});
  assert((await studyPage.text()).includes("Distortion through the reconstruction pipeline"));
  const absentStudy=await fetch(origin+"/experiments?study=S01",{headers:auth});
  assert((await absentStudy.text()).includes("No matching measurements imported into the database yet."));
  const oldResults=await fetch(origin+"/results?metric=mse",{headers:auth,redirect:"manual"});
  assert.equal(oldResults.status,307);
  const target=new URL(oldResults.headers.get("location"),origin);
  assert.equal(target.pathname,"/data");
  assert.equal(target.searchParams.get("metric"),"mse");
  const page=await fetch(origin+"/data?metric=range_normalized_mse&stage=reconstruction",{headers:auth});
  assert.equal(page.status,200);
  const html=await page.text();
  assert(html.includes("0.123")&&html.includes("sample_0002")&&html.includes("sample_0003"));
  assert.equal((await fetch(origin+"/api/visualizations/meta")).status,401);
  const meta=await fetch(origin+"/api/visualizations/meta",{headers:auth});
  assert.equal(meta.status,200);
  const opts=await meta.json();
  assert(opts.samples.includes("sample_0002")&&opts.samples.includes("sample_0003"));
  assert(opts.metrics.includes("range_normalized_mse")&&opts.dimensions.includes("sample"));
  const viz=new URLSearchParams({x:"dimension:sample",y:"metric:range_normalized_mse",stage:"reconstruction"});
  viz.append("sample","sample_0002");viz.append("sample","sample_0003");
  const chart=await fetch(origin+"/api/visualizations/data?"+viz,{headers:auth});
  assert.equal(chart.status,200);
  const result=await chart.json();
  assert.equal(result.points.filter(p=>p.run===marker||p.run===marker+"-second").length,2);
  assert(result.points.some(p=>p.x==="sample_0002"&&p.y===0.123&&p.run===marker));
  const rd={run_id:marker+"-rd",metadata:{protocol:"projection_rd"},observations:[
    {metric:"psnr_db",value:34.68,dimensions:{sample:"sample_0002",stage:"projection",variant:"full",reference:"original_selected_frames",codec:"mct",bps:0.248,requested_ratio:64}}
  ]};
  assert.equal((await post(rd)).status,200);
  const rdQuery=new URLSearchParams({x:"dimension:bps",y:"metric:psnr_db",stage:"projection",sample:"sample_0002"});
  const rdChart=await fetch(origin+"/api/visualizations/data?"+rdQuery,{headers:auth});
  assert.equal(rdChart.status,200);
  assert((await rdChart.json()).points.some(p=>p.run===marker+"-rd"&&p.y===34.68));
  const explorer=new URLSearchParams({explore:"1",x:"dimension:sample",y:"metric:range_normalized_mse:full_compression"});
  const explorerOptions=await fetch(origin+"/api/visualizations/meta?"+explorer,{headers:auth});
  assert.equal(explorerOptions.status,200);
  const scientific=await explorerOptions.json();
  assert(scientific.xAxes.includes("dimension:sample"));
  assert(!scientific.xAxes.includes("dimension:variant"));
  assert(!scientific.xAxes.includes("dimension:reference"));
  assert(scientific.yAxes.includes("metric:range_normalized_mse:full_compression"));
  assert(!scientific.yAxes.some(a=>a.startsWith("dimension:")));
  explorer.append("sample","sample_0002");
  explorer.append("sample","sample_0003");
  const explored=await fetch(origin+"/api/visualizations/data?"+explorer,{headers:auth});
  assert.equal(explored.status,200);
  assert.equal((await explored.json()).points.length,2);
  assert(scientific.filterOptions.run_id.includes(marker));
  assert(scientific.filterOptions.run_id.includes(marker+"-second"));
  explorer.set("filters",JSON.stringify({run_id:marker}));
  const runFiltered=await fetch(origin+"/api/visualizations/data?"+new URLSearchParams({explore:"1",x:"dimension:sample",y:"metric:range_normalized_mse:full_compression",sample:"sample_0002",filters:JSON.stringify({run_id:marker})}),{headers:auth});
  assert.equal(runFiltered.status,200);
  const selectedRun=(await runFiltered.json()).points;
  assert.equal(selectedRun.length,1);
  assert(selectedRun.every(p=>p.run===marker));
  const fresh={...payload,run_id:marker+"-fresh",observations:[{...payload.observations[0],dimensions:{...payload.observations[0].dimensions,sample:"sample_0099",variant:"slab_32rows"}}]};
  assert.equal((await post(fresh)).status,200);
  const afterImport=await fetch(origin+"/api/visualizations/meta?"+new URLSearchParams({explore:"1",x:"dimension:sample",y:"metric:range_normalized_mse:full_compression"}),{headers:auth});
  assert((await afterImport.json()).samples.includes("sample_0099"));
  const typed={run_id:marker+"-typed",metadata:{protocol:"full_compression",source:"hefest",scientific_commit:"a".repeat(40)},
    observations:[16,32].flatMap(requested_ratio=>["projection","reconstruction"].map(stage=>({
      metric:"range_normalized_mse",value:0.01,
      dimensions:{sample:"sample_0004",stage,variant:"full",reference:"test",requested_ratio,reversible:false}
    })))};
  assert.equal((await post(typed)).status,200);
  const typedQuery=new URLSearchParams({explore:"1",x:"dimension:stage",y:"metric:range_normalized_mse:full_compression",sample:"sample_0004",filters:JSON.stringify({requested_ratio:"16",reversible:"false",run_id:typed.run_id})});
  const typedResponse=await fetch(origin+"/api/visualizations/data?"+typedQuery,{headers:auth});
  assert.equal(typedResponse.status,200);
  assert(typedResponse.headers.get("server-timing")?.includes("visualization"));
  const typedPoints=(await typedResponse.json()).points;
  assert.equal(typedPoints.length,2);
  assert(typedPoints.every(p=>p.dimensions.requested_ratio===16&&p.dimensions.reversible===false&&p.provenance.source==="hefest"));

  // Match slab MSE to the same full-volume run and ratio before deriving the plotted error.
  const spatial={run_id:marker+"-spatial",metadata:{protocol:"spatial_representativeness"},
    observations:[4,8].flatMap(requested_ratio=>[
      {variant:"full",rows:2048,value:2},
      {variant:"quick_4rows",rows:4,value:requested_ratio===4?1:3},
      {variant:"slab_16rows",rows:16,value:2}
    ].map(({variant,rows,value})=>({metric:"mse",value,dimensions:{
      sample:"sample_0002",stage:"reconstruction",reference:"uncompressed_full",requested_ratio,variant,rows
    }})))};
  assert.equal((await post(spatial)).status,200);
  const spatialQuery=new URLSearchParams({study:"S04.2",sample:"sample_0002"});
  const spatialResponse=await fetch(origin+"/api/visualizations/data?"+spatialQuery,{headers:auth});
  assert.equal(spatialResponse.status,200);
  const signedPoints=(await spatialResponse.json()).points.filter(p=>p.run===spatial.run_id);
  assert.deepEqual(signedPoints.map(p=>[p.x,p.y]),[[4,-50],[8,50]]);
  assert(signedPoints.every(p=>p.dimensions.rows===4));
  spatialQuery.set("study","S04.1");
  const absoluteResponse=await fetch(origin+"/api/visualizations/data?"+spatialQuery,{headers:auth});
  assert.equal(absoluteResponse.status,200);
  const absolutePoints=(await absoluteResponse.json()).points.filter(p=>p.run===spatial.run_id);
  assert.deepEqual(absolutePoints.map(p=>[p.x,p.y]),[[4,50],[16,0]]);
  explorer.delete("filters");

  explorer.set("x","dimension:reference");
  assert.equal((await fetch(origin+"/api/visualizations/data?"+explorer,{headers:auth})).status,400);
  viz.set("x","invalid");
  assert.equal((await fetch(origin+"/api/visualizations/data?"+viz,{headers:auth})).status,400);
  for(const route of ["/api/studies","/api/journal","/api/literature"]){
    assert.equal((await fetch(origin+route,{headers:auth})).status,404);
  }
  console.log("PASS: Markdown, authentication, explicit result insertion and read-only viewer");
} finally {
  await db.query("DELETE FROM public.observations WHERE run_id=ANY($1)",[[marker,marker+"-second",marker+"-rd",marker+"-fresh",marker+"-typed",marker+"-spatial"]]);
  await db.query("DELETE FROM public.scientific_runs WHERE id=ANY($1)",[[marker,marker+"-second",marker+"-rd",marker+"-fresh",marker+"-typed",marker+"-spatial"]]);
  await db.end();
}

