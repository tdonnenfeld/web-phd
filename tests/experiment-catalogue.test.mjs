import {test} from "node:test";
import assert from "node:assert/strict";
import {experiments,matchesStudy,researchDocuments,studies,studyExperiments} from "../src/lib/experiment-catalogue.ts";
test("stable scientific experiment identities and pinned reports",()=>{
 assert.equal(new Set(experiments.map(e=>e.id)).size,experiments.length);
 assert.ok(experiments.some(e=>e.id==="E12"));
 for(const d of [...researchDocuments,...experiments.flatMap(e=>e.reports)])assert.match(d.ref,/^[a-f0-9]{40}$/);
});
test("match explicit studies and projection acquisition kind",()=>{
 const dark=experiments.find(e=>e.id==="E01b");
 assert.ok(matchesStudy(dark,{id:"historical-tomo2d",metadata:{}}));
 assert.ok(matchesStudy(dark,{id:"projection-1-1",metadata:{study:"projection-rd",manifest:{parameters:{kind:"darks"}}}}));
 assert.equal(matchesStudy(dark,{id:"projection-2-1",metadata:{study:"projection-rd",manifest:{parameters:{kind:"flats"}}}}),false);
});

test("four studies cover every active experiment exactly once",()=>{
 assert.equal(studies.length,4);
 assert.ok(!experiments.some(e=>["E03","E13"].includes(e.id)));
 const ids=studies.flatMap(study=>studyExperiments(study).map(e=>e.id));
 assert.equal(ids.length,experiments.length);
 assert.deepEqual([...ids].sort(),experiments.map(e=>e.id).sort());
});

import {runbooks} from "../src/lib/experiment-runbooks.ts";
test("each active experiment has a manual execution recipe",()=>{
 assert.deepEqual(Object.keys(runbooks).sort(),experiments.map(e=>e.id).sort());
 for(const recipe of Object.values(runbooks))for(const value of Object.values(recipe))assert.ok(value.trim());
});
