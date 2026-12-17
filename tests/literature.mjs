import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {mkdir,readFile,writeFile,symlink,rm} from "node:fs/promises";
import path from "node:path";

export async function testLiterature(origin,auth){
  const title="Understanding and Controlling the Effect of Lossy Raw Data Compression on CT Images";
  const name="UNDERSTANDING_AND_CONTROLLING_THE_EFFECT_OF_LOSSY_RAW_DATA_COMPRESSION_ON_CT_IMAGES.pdf";
  const privateRoot=process.env.PAPERS_DIRECTORY||path.resolve("data/papers");
  const versionedRoot=path.resolve("src/content/assets/papers");
  await mkdir(privateRoot,{recursive:true});
  await mkdir(versionedRoot,{recursive:true});

  const id="ci-"+randomUUID();
  const pdf=Buffer.from("%PDF-1.4\n%%EOF\n");
  const privateFile=path.join(privateRoot,name);
  const approvedName=id+".pdf";
  const approvedFile=path.join(versionedRoot,approvedName);
  const outsideName=id+"-outside.pdf";
  const outsideFile=path.join(privateRoot,outsideName);
  const pngName=id+".png";
  const pngFile=path.join(privateRoot,pngName);
  let created=false;
  try{
    // Do not replace an installed private paper when running tests locally.
    try{
      await writeFile(privateFile,pdf,{flag:"wx"});
      created=true;
    }catch(error){if(error.code!=="EEXIST")throw error;}
    await writeFile(approvedFile,pdf,{flag:"wx"});
    await symlink(path.resolve("src/content/literature.md"),outsideFile);
    await writeFile(pngFile,Buffer.from("not a public image"),{flag:"wx"});

    const paperUrl="/literature?"+new URLSearchParams({paper:title});
    const assetUrl="/assets/papers/"+name;
    assert.equal((await fetch(origin+assetUrl)).status,401);
    const response=await fetch(origin+assetUrl,{headers:auth});
    assert.equal(response.status,200);
    assert.equal(response.headers.get("content-type"),"application/pdf");
    assert.equal(response.headers.get("content-disposition"),"inline");
    assert.equal(response.headers.get("cache-control"),"private, no-store");
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(privateFile));
    for(const file of [outsideName,pngName,id+"-missing.pdf"]){
      assert.equal((await fetch(origin+"/assets/papers/"+file,{headers:auth})).status,404);
    }
    const approved=await fetch(origin+"/assets/papers/"+approvedName,{headers:auth});
    assert.equal(approved.status,200);
    assert.deepEqual(Buffer.from(await approved.arrayBuffer()),pdf);

    const closed=await fetch(origin+paperUrl,{headers:auth});
    assert.equal(closed.status,200);
    const closedHtml=await closed.text();
    assert(closedHtml.includes('role="switch"')&&closedHtml.includes('aria-checked="false"'));
    assert(closedHtml.includes('aria-label="Read papers"'));
    assert(!closedHtml.includes('<iframe'));
    assert(!closedHtml.includes("Lossy Compression for Computed Tomography Datasets"));

    const open=await fetch(origin+paperUrl+"&pdf=1",{headers:auth});
    assert.equal(open.status,200);
    const openHtml=await open.text();
    assert(openHtml.includes('aria-checked="true"'));
    assert(openHtml.includes('<iframe')&&openHtml.includes('src="'+assetUrl+'#view=FitH"'));
    assert(openHtml.includes("<h1>"+title+"</h1>"));
    assert(!openHtml.includes('aria-label="Read papers"'));
    assert(!openHtml.includes('aria-label="Not read papers"'));

    const other=await fetch(origin+"/literature?"+new URLSearchParams({paper:"TomoPy: A Framework for the Analysis of Synchrotron Tomographic Data",pdf:"1"}),{headers:auth});
    const otherHtml=await other.text();
    assert(otherHtml.includes('aria-label="Read papers"'));
    assert(!otherHtml.includes('role="switch"')&&!otherHtml.includes('<iframe'));
  }finally{
    await Promise.all([approvedFile,outsideFile,pngFile,...(created?[privateFile]:[])].map(file=>rm(file,{force:true})));
  }
  console.log("PASS: literature PDF state, authenticated private PDFs, versioned PDFs and path restrictions");
}
