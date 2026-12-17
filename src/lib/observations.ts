import {db} from "./db";
import {metadataCache} from "./visualization-cache";

const definitions: Record<string, {unit: string; definition: string; required: string[]}> = {
  mse: {unit:"squared signal units", definition:"Mean squared difference from reference", required:["sample","stage","variant","reference"]},
  range_normalized_mse: {unit:"1", definition:"MSE divided by squared reference range", required:["sample","stage","variant","reference"]},
  slice_mse: {unit:"squared signal units", definition:"Mean squared error on a reconstruction slice", required:["sample","stage","variant","reference","slice"]},
  nmse_ratio: {unit:"1", definition:"Output/input range-normalized MSE", required:["sample","input_stage","output_stage","variant","reference"]},
  execution_time: {unit:"s", definition:"Elapsed wall-clock phase time", required:["sample","phase"]},
  psnr_db: {unit:"dB", definition:"Global PSNR using uint16 peak intensity", required:["sample","stage","variant","reference","codec","bps"]},
  entropy: {unit:"bits/sample", definition:"Empirical Shannon entropy", required:["sample","stage","variant"]},
  actual_ratio: {unit:"1", definition:"Uncompressed bits divided by compressed bits", required:["sample","codec","requested_ratio","variant"]},
  bps: {unit:"bits/sample", definition:"Compressed bits per original sample", required:["sample","codec","requested_ratio","variant"]},
};

type Obj = Record<string, unknown>;
function object(v: unknown): v is Obj {return !!v && typeof v === "object" && !Array.isArray(v);}
function identifier(v: unknown): v is string {return typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);}
export class InvalidObservation extends Error {}
export async function ingest(payload: unknown) {
  if (!object(payload) || !identifier(payload.run_id) || !object(payload.metadata) ||
      !Array.isArray(payload.observations) || !payload.observations.length || payload.observations.length > 2000)
    throw new InvalidObservation("Expected run_id, metadata and 1–2000 observations");
  const rows = payload.observations.map((row: unknown) => {
    if (!object(row) || typeof row.metric !== "string" || !Object.hasOwn(definitions,row.metric) ||
        typeof row.value !== "number" || !Number.isFinite(row.value) || !object(row.dimensions))
      throw new InvalidObservation("Invalid metric, value or dimensions");
    const def=definitions[row.metric];
    const dims=row.dimensions;
    if (def.required.some(k=>!Object.hasOwn(dims,k)) ||
        Object.entries(dims).some(([k,v])=>!(/^[a-z][a-z0-9_]*$/.test(k)) ||
          !(typeof v==="string" && v.length>0 && v.length<=512 || typeof v==="boolean" || typeof v==="number" && Number.isFinite(v))))
      throw new InvalidObservation("Invalid or missing dimensions for "+row.metric);
    if (typeof dims.sample !== "string" || !/^sample_[0-9]{4,}$/.test(dims.sample) ||
        ["slice","requested_ratio","bps","actual_ratio"].some(k=>Object.hasOwn(dims,k) &&
          (typeof dims[k]!=="number" || (dims[k] as number)<0 || (k==="slice" && !Number.isInteger(dims[k])))))
      throw new InvalidObservation("Invalid sample or numeric dimensions");
    return {metric:row.metric,value:row.value,dimensions:dims};
  });
  const client=await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO public.scientific_runs(id,metadata) VALUES($1,$2) ON CONFLICT DO NOTHING",[payload.run_id,JSON.stringify(payload.metadata)]);
    const check=await client.query("SELECT metadata=$2::jsonb AS same FROM public.scientific_runs WHERE id=$1",[payload.run_id,JSON.stringify(payload.metadata)]);
    if (!check.rows[0]?.same) throw new InvalidObservation("Run ID already exists with different metadata");
    for (const metric of new Set(rows.map(r=>r.metric))) {
      const d=definitions[metric];
      await client.query("INSERT INTO public.metric_definitions(metric,unit,definition,required_dimensions) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",[metric,d.unit,d.definition,d.required]);
    }
    const result=await client.query(`
      INSERT INTO public.observations(metric,value,dimensions,run_id)
      SELECT metric,value,dimensions,$1 FROM jsonb_to_recordset($2::jsonb)
        AS x(metric text,value double precision,dimensions jsonb)
      ON CONFLICT (run_id,metric,dimensions) DO NOTHING`,[payload.run_id,JSON.stringify(rows)]);
    const conflicts=await client.query(`
      SELECT count(*)::int AS n FROM jsonb_to_recordset($2::jsonb)
        AS x(metric text,value double precision,dimensions jsonb)
      JOIN public.observations o ON o.run_id=$1 AND o.metric=x.metric AND o.dimensions=x.dimensions
      WHERE o.value IS DISTINCT FROM x.value`,[payload.run_id,JSON.stringify(rows)]);
    if(conflicts.rows[0].n) throw new InvalidObservation("Conflicting value for existing observation");
    await client.query("COMMIT");
    if(result.rowCount)metadataCache.clear();
    return {inserted:result.rowCount,received:rows.length};
  } catch(e) {await client.query("ROLLBACK");throw e;} finally {client.release();}
}
