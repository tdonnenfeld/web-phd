import {test} from "node:test";
import assert from "node:assert/strict";
import {findingsCatalog} from "../src/lib/findings-catalog.ts";

test("findings catalogue contains current scientific reports and labelled archives",()=>{
 const all=findingsCatalog.flatMap(g=>g.documents.map(d=>g.repo+":"+d.path));
 assert.equal(new Set(all).size,all.length);
 assert.ok(all.includes("tdonnenfeld/phd-experiments:docs/FINDINGS.md"));
 assert.ok(all.includes("tdonnenfeld/tomo-compression:RESULTS_INDEX.md"));
 assert.ok(all.includes("tdonnenfeld/tomo-compression:legacy/tomo2D/out/results.md"));
 assert.equal(findingsCatalog.filter(g=>g.historical).length,3);
 assert.ok(findingsCatalog.every(g=>g.documents.every(d=>d.path.endsWith(".md")&&!d.path.includes(".."))));
});
