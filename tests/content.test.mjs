import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
test("four Markdown studies contain all active experiment recipes",()=>{
 const dir="src/content/experiments";
 assert.deepEqual(readdirSync(dir).sort(),["S01.md","S02.md","S03.md","S04.md"]);
 const text=readdirSync(dir).map(name=>readFileSync(dir+"/"+name,"utf8")).join("\n");
 for(const id of ["E01a","E01b","E01c","E01d","E01e","E02a","E02b","E04","E05","E06","E07","E08","E09","E10","E11","E12","E14","E15"])assert(text.includes("### "+id+" —"));
});
