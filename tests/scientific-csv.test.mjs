import {test} from "node:test";
import assert from "node:assert/strict";
import {parseScientificCsv} from "../src/lib/scientific-csv.ts";

test("historical quoted JSON configs survive import",()=>{
 const csv='sample_id,state,metric,task_config,value\n4186,"kakadu:{""rate"":0.5,""reversible"":false}",rate,"",0.0032672882080078125';
 assert.deepEqual(parseScientificCsv(csv),[{sample_id:4186,state:'kakadu:{"rate":0.5,"reversible":false}',metric:"rate",task_config:null,value:0.0032672882080078125}]);
});
test("preserves exact special values and multiline text",()=>{
 assert.deepEqual(parseScientificCsv('codec,bps,psnr_db,notes\r\nmct,0.5,inf,"one\r\ntwo"\r\n'),[{codec:"mct",bps:0.5,psnr_db:"inf",notes:"one\r\ntwo"}]);
 assert.deepEqual(parseScientificCsv("sample_id,task\n"),[]);
});
test("rejects malformed or duplicate columns",()=>{
 assert.throws(()=>parseScientificCsv("a,a\n1,2"));
 assert.throws(()=>parseScientificCsv('a,b\n1,"bad'));
 assert.throws(()=>parseScientificCsv("a,b\n1"));
});
