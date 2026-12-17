import {test} from "node:test";
import assert from "node:assert/strict";
import {MetadataCache} from "../src/lib/visualization-cache.ts";
import {previewPoints,numericSummary,linearBDRate,matchedRateComparison,codecComparisons,groupSeries} from "../src/lib/plot-math.ts";

test("metadata cache coalesces requests, expires, invalidates and retries rejected work",async()=>{
  const cache=new MetadataCache(60_000,2);
  let calls=0;
  const loader=async()=>++calls;
  assert.deepEqual(await Promise.all([cache.get("a",loader),cache.get("a",loader)]),[1,1]);
  cache.clear();
  assert.equal(await cache.get("a",loader),2);
  await assert.rejects(cache.get("failure",async()=>{throw Error("temporary");}));
  assert.equal(await cache.get("failure",loader),3);
  assert.equal(await cache.get("b",loader),4);
  assert.equal(await cache.get("a",loader),5);
  const immediate=new MetadataCache(0);
  assert.equal(await immediate.get("x",loader),6);
  assert.equal(await immediate.get("x",loader),7);
});

const point=(i,y,codec="kakadu",run="test",reference="original")=>({id:String(i),x:i+1,y,sample:"sample_0001",run,dimensions:{sample:"sample_0001",codec,reference,bps:i+1,requested_ratio:16/(i+1),actual_ratio:16/(i+1),group_size:codec==="mct"?4:1}});
test("dense preview keeps first, last and positive/negative extrema without mutating input",()=>{
  const points=Array.from({length:5000},(_,i)=>point(i,i===1111?1000:i===2100?-1000:0));
  const result=previewPoints(points,120);
  assert(result.length<=120);
  assert.equal(result[0].id,"0");
  assert.equal(result.at(-1).id,"4999");
  assert(result.some(p=>p.y===1000)&&result.some(p=>p.y===-1000));
  assert.equal(points.length,5000);
});
test("summary percentiles use all observations",()=>{
  assert.deepEqual(numericSummary([1,2,3,4,5]),{count:5,min:1,p05:1.2,median:3,p95:4.8,max:5});
  assert.equal(numericSummary([]),null);
});
test("matched-rate comparison interpolates in log bitrate without extrapolating",()=>{
  const before=[{rate:1,quality:20},{rate:4,quality:40}];
  const after=[{rate:.5,quality:21},{rate:2,quality:32},{rate:8,quality:51}];
  const result=matchedRateComparison(before,after);
  assert.equal(result.length,1);
  assert.equal(result[0].baseline,30);
  assert.equal(result[0].difference,2);
  assert.equal(matchedRateComparison([{rate:1,quality:1},{rate:1,quality:2}],after).length,0);
});
test("BD-rate on constant multiplicative rate savings is exact, with no extrapolation",()=>{
  const before=[1,2,4,8].map((rate,i)=>({rate,quality:20+5*i}));
  const after=before.map(p=>({rate:p.rate*.75,quality:p.quality}));
  const result=linearBDRate(before,after);
  assert(Math.abs(result.percent+25)<1e-10);
  assert.equal(result.low,20);assert.equal(result.high,35);
  assert.equal(linearBDRate(before,after.map(p=>({...p,quality:p.quality+100}))),null);
  assert.equal(linearBDRate(before,after.map((p,i)=>({...p,quality:i===2?10:p.quality}))),null);
  assert.equal(linearBDRate(before.slice(0,3),after),null);
});
test("codec comparisons retain runs/references and refuse ambiguous codec settings",()=>{
  const baseline=[0,1,2,3].map(i=>point(i,20+5*i));
  const candidate=[0,1,2,3].map(i=>point(i,22+5*i,"mct"));
  assert.equal(groupSeries([...baseline,...candidate],"dimension:bps","metric:psnr_db").length,2);
  assert.equal(codecComparisons([...baseline,...candidate],"kakadu","mct","dimension:bps","metric:psnr_db").length,1);
  assert.equal(codecComparisons([...baseline,...candidate.map(p=>({...p,run:"other"}))],"kakadu","mct","dimension:bps","metric:psnr_db").length,0);
  assert.equal(codecComparisons([...baseline,...candidate.map(p=>({...p,dimensions:{...p.dimensions,reference:"different"}}))],"kakadu","mct","dimension:bps","metric:psnr_db").length,0);
  assert.equal(codecComparisons([...baseline,...candidate,...candidate.map(p=>({...p,dimensions:{...p.dimensions,group_size:8}}))],"kakadu","mct","dimension:bps","metric:psnr_db").length,0);
});
