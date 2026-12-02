import {randomUUID} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import {open,realpath,readdir} from "node:fs/promises";
import {constants} from "node:fs";
import {join} from "node:path";
import {measurementRows} from "@/lib/measurement-index";
import {db} from "@/lib/db";
import {validateVariant,validId} from "@/lib/dataset-metadata";
import {LOCAL_BUNDLE_LIMITS,unpackBundle} from "@/lib/run-bundle";
import {storeRunFiles} from "@/lib/run-storage";
import type {PalmaLaunch} from "@prisma/client";

const workflow="https://api.github.com/repos/tdonnenfeld/phd-experiments/actions/workflows/palma-tomo.yml";
const runApi="https://api.github.com/repos/tdonnenfeld/phd-experiments/actions/runs";
const methods=["mct","stacked","independent"] as const;
type Method=typeof methods[number];
function validMethod(value:unknown):value is Method{return typeof value==="string"&&methods.some(m=>m===value); }
const repositories={legacy:"tdonnenfeld/tomo-mct-pipeline",unified:"tdonnenfeld/tomo-compression"} as const;
type Backend=keyof typeof repositories;
function validBackend(value:unknown):value is Backend{return typeof value==="string"&&Object.hasOwn(repositories,value);}
const variants={"quick_4rows":4,"slab_16rows":16,"slab_32rows":32} as const;
type VariantId=keyof typeof variants;
function validVariant(value:unknown):value is VariantId{return typeof value==="string"&&Object.hasOwn(variants,value);}
export const activeStatuses=["dispatching","queued","running","unknown","import_pending"];
export function configured(){
  return Boolean(process.env.PHD_ACTIONS_TOKEN&&process.env.PHD_DATASETS_DIR&&process.env.PHD_RESULTS_DIR&&process.env.PHD_ARTIFACTS_DIR);
}
async function github(url:string,init:RequestInit={}){
  const token=process.env.PHD_ACTIONS_TOKEN;
  if(!token)throw Error("Palma Actions token is not configured");
  return fetch(url,{...init,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000),headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json"}});
}
async function readFile(path:string,max:number){
  const file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const stat=await file.stat();
    if(!stat.isFile())throw Error("Not a regular local file");
    if(stat.size>max)throw Error(`Local file exceeds ${max} bytes (received ${stat.size} bytes)`);
    const buffer=Buffer.alloc(stat.size);
    let offset=0;
    while(offset<buffer.length){
      const {bytesRead}=await file.read(buffer,offset,buffer.length-offset,offset);
      if(!bytesRead)throw Error("Incomplete local file");
      offset+=bytesRead;
    }
    return buffer;
  }finally{await file.close();}
}
async function localDataset(datasetId:string,variantId:VariantId,register=true){
  if(!validId(datasetId))throw Error("Invalid dataset ID");
  const root=process.env.PHD_DATASETS_DIR;
  if(!root)throw Error("Palma datasets not configured");
  const base=await realpath(root);
  const dir=join(base,datasetId,variantId);
  if(await realpath(dir)!==dir)throw Error("Unexpected dataset directory");
  const metadata=validateVariant(JSON.parse((await readFile(join(dir,"manifest.json"),100000)).toString("utf8")));
  if(metadata.dataset_id!==datasetId||metadata.variant_id!==variantId||metadata.environment!=="palma"||!Array.isArray(metadata.shape)||metadata.shape[1]!==variants[variantId]||typeof metadata.sha256!=="string")throw Error("Unexpected local dataset metadata");
  const info={sha256:metadata.sha256,projections:Number(metadata.shape[0])};
  if(!register)return info;
  await db.researchDataset.upsert({where:{id:datasetId},create:{id:datasetId,title:datasetId},update:{}});
  const variant=await db.datasetVariant.upsert({where:{datasetId_variantId:{datasetId,variantId}},create:{datasetId,variantId,metadata},update:{}});
  if(!variant.metadata||typeof variant.metadata!=="object"||Array.isArray(variant.metadata)||variant.metadata.sha256!==metadata.sha256||variant.metadata.environment!=="palma")throw Error("Registered dataset conflicts with local manifest");
  return info;
}
export async function availableVariants(){
  if(!configured())return [];
  const root=process.env.PHD_DATASETS_DIR!;
  const dirs=await readdir(root,{withFileTypes:true}).catch(()=>[]);
  const samples=dirs.filter(d=>d.isDirectory()&&validId(d.name)).map(d=>d.name).sort();
  const found=await Promise.all(samples.flatMap(datasetId=>(Object.keys(variants) as VariantId[]).map(async id=>{
    try{const info=await localDataset(datasetId,id,false);return {datasetId,id,rows:variants[id],projections:info.projections,available:true};}
    catch{return null;}
  })));
  return found.filter(v=>v!==null);
}
export async function launch(experimentId:string,input:unknown,commit:unknown,variantId:unknown="quick_4rows",backend:unknown="unified",projectionIndex:unknown=0,sliceIndices:unknown=[0],datasetId:unknown="sample_0001",method:unknown="mct"){
  if(!configured())throw Error("Palma execution is not configured");
  const selected=Array.isArray(input)?input:[input];
  if(backend==="legacy")throw Error("Legacy backend is retained for historical runs only; select unified");
  if(!selected.length||selected.length>6||selected.some(r=>typeof r!=="number"||![2,4,8,16,32,64].includes(r))||new Set(selected).size!==selected.length||typeof commit!=="string"||(commit!==""&&!/^[a-f0-9]{40}$/.test(commit)))throw Error("Invalid ratio or commit");
  const ratios=(selected as number[]).sort((a,b)=>a-b);
  if(!await db.researchExperiment.findUnique({where:{id:experimentId}}))throw Error("Experiment not found");
  if(!validVariant(variantId))throw Error("Unsupported detector slab");
  if(variantId!=="quick_4rows"&&ratios.length!==1)throw Error("Larger slabs initially support one ratio per run");
  if(!validBackend(backend))throw Error("Unsupported scientific backend");
  if(!validId(datasetId))throw Error("Invalid dataset ID");
  if(!validMethod(method)||backend==="legacy"&&method!=="mct")throw Error("Baseline methods require the unified scientific backend");
  const {sha256:datasetSha,projections}=await localDataset(datasetId,variantId);
  if(method!=="independent"&&projections%4!==0)throw Error("Stacked methods require a projection count divisible by four");
  if(typeof projectionIndex!=="number"||!Number.isSafeInteger(projectionIndex)||projectionIndex<0||projectionIndex>=projections)throw Error("Projection index outside dataset");
  if(!Array.isArray(sliceIndices)||sliceIndices.length<1||sliceIndices.length>4||new Set(sliceIndices).size!==sliceIndices.length||sliceIndices.some(i=>typeof i!=="number"||!Number.isSafeInteger(i)||i<0||i>=variants[variantId]))throw Error("Choose one to four unique reconstruction slice indices within dataset");
  const slices=(sliceIndices as number[]).slice().sort((a,b)=>a-b);
  const request=await db.$transaction(async tx=>{
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(712530)`;
    if(await tx.palmaLaunch.findFirst({where:{status:{in:activeStatuses}}}))throw Error("A Palma request is already active; refresh its status first");
    return tx.palmaLaunch.create({data:{id:randomUUID(),experimentId,ratio:ratios[0],ratios,datasetId,variantId,backend,method,projectionIndex,slices,pipelineCommit:commit,datasetSha,status:"dispatching"}});
  });
  try{
    const response=await github(workflow+"/dispatches",{method:"POST",body:JSON.stringify({ref:"main",inputs:{request_id:request.id,experiment_id:experimentId,pipeline_commit:commit,ratio:String(ratios[0]),ratios:ratios.join(" "),variant:variantId,backend,dataset:datasetId,method,projection_index:String(projectionIndex),slices:slices.join(" ")}})});
    if(!response.ok){
      const status=response.status>=500?"unknown":"dispatch_failed";
      return db.palmaLaunch.update({where:{id:request.id},data:{status,message:"GitHub dispatch returned HTTP "+response.status}});
    }
    return db.palmaLaunch.update({where:{id:request.id},data:{status:"queued"}});
  }catch{
    return db.palmaLaunch.update({where:{id:request.id},data:{status:"unknown",message:"Dispatch outcome unknown; refresh before retrying"}});
  }
}
type GitHubRun={id:number;display_title:string;status:string;conclusion:string|null;run_attempt:number};
async function getRun(request:PalmaLaunch):Promise<GitHubRun|null>{
  const url=request.githubRunId?runApi+"/"+request.githubRunId:workflow+"/runs?event=workflow_dispatch&branch=main&per_page=100";
  const response=await github(url);
  if(!response.ok)throw Error("GitHub status returned HTTP "+response.status);
  const data=await response.json();
  const title="Palma tomography / "+request.id;
  const run=request.githubRunId?data:(data.workflow_runs as GitHubRun[]).find(r=>r.display_title===title);
  if(!run)return null;
  if(run.display_title!==title||!Number.isSafeInteger(run.id)||run.id<1||!Number.isSafeInteger(run.run_attempt)||run.run_attempt<1)throw Error("Unexpected GitHub run identity");
  return run;
}
async function importResult(request:PalmaLaunch,run:GitHubRun){
  const {datasetId,variantId}=request;
  if(!validId(datasetId)||!validMethod(request.method))throw Error("Invalid requested dataset or method");
  if(!validBackend(request.backend))throw Error("Unsupported scientific backend");
  if(!validVariant(variantId))throw Error("Unsupported requested detector slab");
  const root=process.env.PHD_RESULTS_DIR;
  if(!root)throw Error("Palma results not configured");
  const key="palma-"+run.id+"-"+run.run_attempt;
  const {manifest,files}=unpackBundle(await readFile(join(root,key+".zip"),LOCAL_BUNDLE_LIMITS.archive),LOCAL_BUNDLE_LIMITS);
  if(manifest.experiment_id!==request.experimentId||manifest.run_id!==key||manifest.workflow_run_id!==run.id||manifest.environment!=="palma"||manifest.repository!==repositories[request.backend]||manifest.dataset_id!==datasetId||manifest.variant_id!==variantId||manifest.dataset_sha256!==request.datasetSha||(request.pipelineCommit&&manifest.commit!==request.pipelineCommit))throw Error("Result provenance does not match request");
  const parameters=manifest.parameters;
  if(!parameters||typeof parameters!=="object"||Array.isArray(parameters)||JSON.stringify((parameters as Record<string,unknown>).ratios)!==JSON.stringify(request.ratios.length?request.ratios:[request.ratio]))throw Error("Result ratio differs from request");
  const visual=parameters as Record<string,unknown>;
  if((visual.method??"mct")!==request.method)throw Error("Result compression method differs from request");
  if(visual.projection_index!==request.projectionIndex||!isDeepStrictEqual(visual.slices,request.slices))throw Error("Result visual indices differ from request");
  if(manifest.status!==(run.conclusion==="success"?"completed":"failed"))throw Error("Result status differs from workflow");
  const variant=await db.datasetVariant.findUnique({where:{datasetId_variantId:{datasetId,variantId}}});
  if(!variant||!variant.metadata||typeof variant.metadata!=="object"||Array.isArray(variant.metadata)||variant.metadata.sha256!==request.datasetSha||variant.metadata.environment!=="palma")throw Error("Dataset registration changed");
  const artifacts=await storeRunFiles(files);
  await db.$transaction(async tx=>{
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(712531)`;
    const existing=await tx.experimentRun.findUnique({where:{experimentId_runKey:{experimentId:request.experimentId,runKey:key}}});
    if(existing&&!isDeepStrictEqual(existing.manifest,manifest))throw Error("Existing imported run conflicts with local bundle");
    if(!existing){
      const imported=await tx.experimentRun.create({data:{experimentId:request.experimentId,datasetVariantId:variant.id,runKey:key,manifest,measurements:{create:measurementRows(files)}},select:{id:true}});
      await tx.runFile.createMany({data:artifacts.map(file=>({...file,runId:imported.id}))});
    }
    await tx.palmaLaunch.update({where:{id:request.id},data:{status:manifest.status,message:"Results imported",githubRunId:String(run.id)}});
  },{maxWait:10000,timeout:120000});
}
async function updateActive(id:string,data:{status?:string;message?:string;githubRunId?:string}){
  await db.palmaLaunch.updateMany({where:{id,status:{in:activeStatuses}},data});
}
export async function syncLaunch(request:PalmaLaunch){
  try{
    const run=await getRun(request);
    if(!run){
      if(Date.now()-request.createdAt.getTime()>10*60*1000)await updateActive(request.id,{status:"unknown",message:"No matching GitHub run found; check Actions before releasing this request"});
      return;
    }
    const githubRunId=String(run.id);
    if(run.status!=="completed"){
      await updateActive(request.id,{githubRunId,status:run.status==="in_progress"?"running":"queued",message:""});
      return;
    }
    try{await importResult(request,run);}
    catch(e){
      const missing=(e as NodeJS.ErrnoException).code==="ENOENT";
      await updateActive(request.id,{githubRunId,status:run.conclusion==="success"?"import_pending":"failed",message:missing?"Workflow ended without a readable result ZIP":e instanceof Error?e.message:"Result import failed"});
    }
  }catch{
    await updateActive(request.id,{message:"Could not refresh GitHub status; retry shortly"});
  }
}
