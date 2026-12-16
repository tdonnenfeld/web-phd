import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";

test("four Markdown studies contain all active experiment recipes",()=>{
 const dir="src/content/experiments";
 const expected={
  "S01.md":["Dataset characterization","Inter-frame prediction"],
  "S02.md":["Darkfield rate-distortion","Flatfield rate-distortion","Projection rate-distortion","HEVC compression","Independent / MCT / HEVC comparison","Full acquisition roundtrip"],
  "S03.md":["Volume comparison","Stage error propagation","Padding ablation","Calibrated propagation","Codec baselines"],
  "S04.md":["Backend validation","Slab convergence","Center of rotation","Normalization ablation","ENDOR reference validation"]
 };
 assert.deepEqual(readdirSync(dir).sort(),Object.keys(expected));
 for(const [name,titles] of Object.entries(expected)){
  const text=readFileSync(dir+"/"+name,"utf8");
  const headings=text.split(/\r?\n/).filter(line=>line.startsWith("### ")).map(line=>line.slice(4));
  for(const title of titles)assert(headings.includes(title),name+": missing "+title);
  assert.doesNotMatch(text,/^#{1,6}\s+E\d+[a-z]?\b/m,name+": legacy experiment heading");
 }
});
