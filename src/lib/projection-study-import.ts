import {createHash} from "node:crypto";
import {open,realpath} from "node:fs/promises";
import {constants} from "node:fs";
import {join} from "node:path";
import {db} from "@/lib/db";
import {validateRun} from "@/lib/run-bundle";
import {storeArtifact} from "@/lib/run-storage";
import {parseScientificCsv} from "@/lib/scientific-csv";
import type {Prisma} from "@prisma/client";

const tablesByStudy={
  "characterize":["frames","summary"],
  "projection-rd":["rd"],
  "phase-stepping":["rd","energy"],
  "hevc-rd":["rd"],
} as const;
const historicalTables=["rd","legacy_rd","prediction","gi","metrics","samples","runs"] as const;
const historicalCommit="7825f199ea39d6aa39d23f539f4292d489f19e53";
const legacyFigures=["analysis_dark","analysis_flat","analysis_projections","rate_distortion_dark","rate_distortion_flat","rate_distortion_projections","fourier_phase_stepping_rate_distortion","rd_comparison","rd_curve"];
export const projectionStudyId=/^(?:projection-\d+-\d+|projection-cluster-(?:characterize|projection-rd|phase-stepping|hevc-rd)-\d+|historical-tomo2d)$/;
async function read(dir:string,name:string){
  const path=join(dir,name);
  if(await realpath(path)!==path)throw Error("Unexpected study file path");
  const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{const s=await f.stat();if(!s.isFile()||s.size>12*1024*1024)throw Error("Invalid study file size: "+name);return await f.readFile();}finally{await f.close();}
}
export async function importProjectionStudy(base:string,id:string){
  if(!projectionStudyId.test(id))throw Error("Invalid projection study ID");
  const dir=join(base,id);if(await realpath(dir)!==dir)throw Error("Unexpected study directory");
  const existing=await db.researchStudy.findUnique({where:{id},select:{id:true}});
  if(existing)return;
  const historical=id==="historical-tomo2d";
  const raw=JSON.parse((await read(dir,historical?"study.json":"manifest.json")).toString("utf8"));
  let names:readonly string[],figures:readonly string[],metadata:Prisma.InputJsonObject;
  if(historical){
    if(raw.kind!=="historical-tomo2d"||raw.commit!==historicalCommit||raw.repository!=="tdonnenfeld/tomo-compression"||typeof raw.checksums!=="object"||raw.checksums===null)throw Error("Invalid historical provenance");
    names=historicalTables;figures=legacyFigures;metadata=raw;
  }else{
    const manifest=validateRun(raw);
    const study=raw.parameters.study;
    if(typeof study!=="string"||!Object.hasOwn(tablesByStudy,study)||manifest.repository!=="tdonnenfeld/tomo-compression"||manifest.status!=="completed")throw Error("Invalid or incomplete projection study");
    const cluster=id.startsWith("projection-cluster-");
    if(cluster){
      if(manifest.environment!=="cluster"||id!=="projection-cluster-"+manifest.run_id||!manifest.run_id.startsWith(study+"-"))throw Error("Cluster study identity mismatch");
    }else{
      if(manifest.environment!=="palma"||manifest.run_id!==id||String(raw.workflow_run_id)!==id.split("-")[1])throw Error("Palma study identity mismatch");
    }
    names=tablesByStudy[study as keyof typeof tablesByStudy];
    figures=study==="characterize"?["characterization"]:["rd"];
    metadata={kind:"projection-study",study,manifest};
  }
  const tables:Record<string,ReturnType<typeof parseScientificCsv>>={};
  const verify=(name:string,data:Buffer)=>{
    if(historical&&raw.checksums[name]!==createHash("sha256").update(data).digest("hex"))throw Error("Historical checksum mismatch: "+name);
  };
  for(const name of names){
    const file=name+".csv",data=await read(dir,file);verify(file,data);
    tables[name]=parseScientificCsv(data.toString("utf8"));
    if(!tables[name].length&&name!=="runs")throw Error("Empty study table: "+name);
  }
  const images:Record<string,{digest:string;size:number}>={};
  for(const name of figures){
    const file=name+".png",data=await read(dir,file);verify(file,data);
    if(!data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error("Invalid PNG: "+file);
    images["figures/"+file]=await storeArtifact(data);
  }
  const indexed={...metadata,images,storageVersion:1};
  await db.researchStudy.upsert({where:{id},create:{id,metadata:indexed,tables:tables as Prisma.InputJsonValue},update:{}});
}
