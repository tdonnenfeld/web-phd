import {validId} from "@/lib/dataset-metadata";
import type {Prisma} from "@prisma/client";

const extensions=/\.(json|csv|md|png|jpe?g|webp|ya?ml|log|txt)$/i;
export function safePath(path:string){
  return path.length<=400&&path.split("/").every(p=>/^[A-Za-z0-9_-][A-Za-z0-9_. -]*$/.test(p))&&extensions.test(path);
}
function record(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==="object"&&!Array.isArray(v);}
export function validateRun(v:unknown){
  if(!record(v)||JSON.stringify(v).length>100000)throw Error("Invalid manifest");
  const {schema_version,experiment_id,run_id,repository,commit,environment,dataset_id,variant_id,dataset_sha256,status,parameters,created_at,metric_definitions,duration_seconds,software,workflow_run_id}=v;
  const keys=["schema_version","experiment_id","run_id","repository","commit","environment","dataset_id","variant_id","dataset_sha256","status","parameters","created_at","metric_definitions","duration_seconds","software","workflow_run_id"];
  if(Object.keys(v).some(k=>!keys.includes(k))||schema_version!==1||![experiment_id,run_id,dataset_id,variant_id].every(validId))throw Error("Invalid manifest identifiers");
  if(typeof repository!=="string"||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)||typeof commit!=="string"||! /^[a-f0-9]{40}$/.test(commit))throw Error("Invalid repository or commit");
  if(environment!=="palma"&&environment!=="cluster"||status!=="completed"&&status!=="failed")throw Error("Invalid environment or status");
  if(typeof dataset_sha256!=="string"||!/^[a-f0-9]{64}$/.test(dataset_sha256))throw Error("Invalid dataset checksum");
  if(!record(parameters)||!record(metric_definitions)||!Object.values(metric_definitions).every(x=>typeof x==="string"))throw Error("Invalid parameters or metrics");
  if(typeof created_at!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/i.test(created_at)||!Number.isFinite(Date.parse(created_at)))throw Error("Invalid execution date");
  if(duration_seconds!==undefined&&(typeof duration_seconds!=="number"||!Number.isFinite(duration_seconds)||duration_seconds<0))throw Error("Invalid duration");
  if(software!==undefined&&(!record(software)||!Object.values(software).every(x=>typeof x==="string")))throw Error("Invalid software");
  if(workflow_run_id!==undefined&&(typeof workflow_run_id!=="number"||!Number.isSafeInteger(workflow_run_id)||workflow_run_id<1))throw Error("Invalid workflow ID");
  return v as Prisma.InputJsonObject & {experiment_id:string;run_id:string;dataset_id:string;variant_id:string;dataset_sha256:string;environment:string;status:string};
}

