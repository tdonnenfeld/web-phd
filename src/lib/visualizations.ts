import {db} from "./db";
import {getStudyFigure, type StudyFigure} from "./study-figures";

export async function visualizationOptions(figure?: StudyFigure) {
  const {rows:[options]} = await db.query(`
    WITH selected AS (
      SELECT o.* FROM public.observations o JOIN public.scientific_runs r ON r.id=o.run_id
      WHERE ($1::text IS NULL OR (r.metadata->>\'protocol\'=$1 AND o.metric=$2 AND o.dimensions @> $3::jsonb))
    )
    SELECT
      ARRAY(SELECT DISTINCT dimensions->>'sample' FROM selected WHERE dimensions ? 'sample' ORDER BY 1) AS samples,
      ARRAY(SELECT DISTINCT metric FROM selected ORDER BY 1) AS metrics,
      ARRAY(SELECT DISTINCT k FROM selected CROSS JOIN LATERAL jsonb_object_keys(dimensions) AS keys(k) ORDER BY 1) AS dimensions,
      ARRAY(SELECT DISTINCT dimensions->>'stage' FROM selected WHERE dimensions ? 'stage' ORDER BY 1) AS stages,
      ARRAY(SELECT DISTINCT dimensions->>'requested_ratio' FROM selected WHERE dimensions ? 'requested_ratio' ORDER BY 1) AS ratios
  `,[figure?.protocol??null,figure?.y.split(":")[1]??null,JSON.stringify(figure?.dimensions??{})]);
  return options as {samples:string[];metrics:string[];dimensions:string[];stages:string[];ratios:string[]};
}

export async function visualizationData(params: URLSearchParams) {
  const preset=params.get("study");
  const figure=preset?getStudyFigure(preset):undefined;
  if(preset&&!figure)throw new RangeError("Unknown study figure.");
  const options=await visualizationOptions(figure);
  const x=figure?.x??params.get("x")??"", y=figure?.y??params.get("y")??"";
  const samples=params.getAll("sample"), stage=params.get("stage")??"", ratio=params.get("ratio")??"";
  const valid=(axis:string)=>options.metrics.some(m=>axis==="metric:"+m)||options.dimensions.some(d=>axis==="dimension:"+d);
  if(!valid(x)||!valid(y)||!samples.length||samples.some(s=>!options.samples.includes(s))||
    (stage&&!options.stages.includes(stage))||(ratio&&!options.ratios.includes(ratio)))
    throw new RangeError("Choose valid axes, samples and filters.");
  // A metric is an observation's value. A dimension is read directly from that
  // observation. Prefer an existing numeric dimension for rate coordinates.
  const xm=x.startsWith("metric:"), ym=y.startsWith("metric:");
  const xkey=x.split(":")[1], ykey=y.split(":")[1];
  const anchor=ym?ykey:xm?xkey:(params.get("metric")??options.metrics[0]);
  if(!options.metrics.includes(anchor)) throw new RangeError("Choose an observation metric for dimension-only axes.");
  const secondary=xm&&ym&&xkey!==ykey?xkey:null;
  const {rows}=await db.query(`
    SELECT a.id, a.run_id, a.dimensions, a.value,
           CASE WHEN $5::text IS NULL THEN NULL ELSE matched.value END AS secondary,
           matched.n AS matches
    FROM public.observations a
    JOIN public.scientific_runs r ON r.id=a.run_id
    LEFT JOIN LATERAL (
      SELECT count(*)::int AS n, min(candidate.value) AS value
      FROM (
        SELECT b.value FROM public.observations b
        WHERE b.run_id=a.run_id AND b.metric=$5
          AND b.dimensions->>'sample'=a.dimensions->>'sample'
          AND (b.dimensions <@ a.dimensions OR b.dimensions @> a.dimensions)
        LIMIT 2
      ) candidate
    ) matched ON $5::text IS NOT NULL
    WHERE a.metric=$1 AND a.dimensions->>'sample'=ANY($2::text[])
      AND ($3='' OR a.dimensions->>'stage'=$3)
      AND ($4='' OR a.dimensions->>'requested_ratio'=$4)
      AND ($6::text IS NULL OR (r.metadata->>'protocol'=$6 AND a.dimensions @> $7::jsonb))
    ORDER BY a.id LIMIT 100001
  `,[anchor,samples,stage,ratio,secondary,figure?.protocol??null,JSON.stringify(figure?.dimensions??{})]);
  if(rows.length>100000) throw new RangeError("More than 100,000 observations. Narrow your filters.");
  let omitted=0;
  const points=rows.flatMap(r=>{
    const xv=xm?(secondary?(r.matches===1?r.secondary:null):r.value):r.dimensions[xkey];
    const yv=ym?r.value:r.dimensions[ykey];
    if(!["number","string","boolean"].includes(typeof xv)||!["number","string","boolean"].includes(typeof yv)){
      omitted++; return [];
    }
    return [{x:xv,y:yv,sample:r.dimensions.sample,run:r.run_id,dimensions:r.dimensions,id:String(r.id)}];
  });
  return {points,omitted,anchor};
}
