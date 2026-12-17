import {db} from "./db";
import {metadataCache} from "./visualization-cache";
import {getStudyFigure, type StudyFigure} from "./study-figures";

export function visualizationOptions(figure?: StudyFigure) {
  return metadataCache.get("options:"+JSON.stringify(figure??null),()=>loadVisualizationOptions(figure));
}

async function loadVisualizationOptions(figure?: StudyFigure) {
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

// Match the graph's axis semantics before exposing selectable filter values.
export function compatibleVisualizationOptions(params: URLSearchParams) {
  const key=new URLSearchParams(params);key.sort();
  return metadataCache.get("compatible:"+key.toString(),()=>loadCompatibleVisualizationOptions(params));
}

async function loadCompatibleVisualizationOptions(params: URLSearchParams) {
  const study=params.get("study"), figure=study?getStudyFigure(study):undefined;
  if(study&&!figure)throw new RangeError("Unknown study figure.");
  const global=await visualizationOptions(figure);
  const axes=[...global.dimensions.map(d=>"dimension:"+d),...global.metrics.map(m=>"metric:"+m)];
  const x=figure?.x??(axes.includes(params.get("x")??"")?params.get("x")!:axes[0]??"");
  const [xt,xkey]=x.split(":");
  const scoped=[figure?.protocol??null,JSON.stringify(figure?.dimensions??{})];
  const empty={x,y:figure?.y??"",yAxes:[] as string[],metrics:[] as string[],metric:"",stages:[] as string[],stage:"",ratios:[] as string[],ratio:"",samples:[] as string[]};
  if(!xkey||!axes.includes(x))return empty;
  const {rows:compatible}=await db.query(`
    WITH selected AS (
      SELECT o.* FROM public.observations o JOIN public.scientific_runs r ON r.id=o.run_id
      WHERE ($1::text IS NULL OR (r.metadata->>'protocol'=$1 AND o.dimensions @> $2::jsonb))
    ), anchor AS (
      SELECT * FROM selected WHERE ($3='metric' AND metric=$4) OR ($3='dimension' AND dimensions ? $4)
    )
    SELECT DISTINCT 'dimension:'||k AS axis FROM anchor CROSS JOIN LATERAL jsonb_object_keys(dimensions) AS keys(k)
    UNION
    SELECT DISTINCT 'metric:'||metric FROM anchor
    UNION
    SELECT DISTINCT 'metric:'||a.metric FROM selected a
    WHERE $3='metric' AND a.metric<>$4 AND (
      SELECT count(*) FROM (
        SELECT 1 FROM public.observations b WHERE b.run_id=a.run_id AND b.metric=$4
          AND b.dimensions->>'sample'=a.dimensions->>'sample'
          AND (b.dimensions <@ a.dimensions OR b.dimensions @> a.dimensions)
        LIMIT 2
      ) matches
    )=1
  `,[...scoped,xt,xkey]);
  const yAxes=compatible.map(r=>String(r.axis)).filter(a=>a!==x&&axes.includes(a)).sort();
  const y=figure?.y??(yAxes.includes(params.get("y")??"")?params.get("y")!:yAxes.find(a=>a.startsWith("metric:"))??yAxes[0]??"");
  if(!y||!yAxes.includes(y))return {...empty,yAxes,y};
  const [yt,ykey]=y.split(":");
  const anchor=yt==="metric"?ykey:xt==="metric"?xkey:null;
  const secondary=xt==="metric"&&yt==="metric"?xkey:null;
  const {rows:available}=await db.query(`
    SELECT DISTINCT a.metric, a.dimensions->>'sample' AS sample,
      a.dimensions->>'stage' AS stage, a.dimensions->>'requested_ratio' AS ratio
    FROM public.observations a JOIN public.scientific_runs r ON r.id=a.run_id
    WHERE ($1::text IS NULL OR (r.metadata->>'protocol'=$1 AND a.dimensions @> $2::jsonb))
      AND ($3::text IS NULL OR a.metric=$3)
      AND ($4='metric' OR a.dimensions ? $5)
      AND ($6='metric' OR a.dimensions ? $7)
      AND ($8::text IS NULL OR (
        SELECT count(*) FROM (
          SELECT 1 FROM public.observations b WHERE b.run_id=a.run_id AND b.metric=$8
            AND b.dimensions->>'sample'=a.dimensions->>'sample'
            AND (b.dimensions <@ a.dimensions OR b.dimensions @> a.dimensions)
          LIMIT 2
        ) matches
      )=1)
      AND (COALESCE($9::text,'') NOT IN ('S04.1','S04.2') OR (
        a.dimensions->>'rows' IN ('4','16','32') AND EXISTS (
          SELECT 1 FROM public.observations b WHERE b.run_id=a.run_id AND b.metric=a.metric
            AND b.dimensions->>'variant'='full' AND b.dimensions->>'rows'='2048' AND b.value>0
            AND (b.dimensions-'variant'-'rows')=(a.dimensions-'variant'-'rows')
        )
      ))
  `,[...scoped,anchor,xt,xkey,yt,ykey,secondary,study]);
  const values=(rows:Record<string,unknown>[],key:string)=>[...new Set(rows.map(r=>r[key]).filter((v):v is string=>typeof v==="string"))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  const metrics=values(available,"metric");
  const metric=anchor??(metrics.includes(params.get("metric")??"")?params.get("metric")!:metrics[0]??"");
  const byMetric=available.filter(r=>r.metric===metric);
  const stages=values(byMetric,"stage");
  const stage=stages.includes(params.get("stage")??"")?params.get("stage")!:"";
  const byStage=byMetric.filter(r=>!stage||r.stage===stage);
  const ratios=values(byStage,"ratio");
  const ratio=ratios.includes(params.get("ratio")??"")?params.get("ratio")!:figure?.ratio?ratios[0]??"":"";
  const samples=values(byStage.filter(r=>!ratio||r.ratio===ratio),"sample");
  return {x,y,yAxes,metrics,metric,stages,stage,ratios,ratio,samples};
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
  if(preset==="S04.1"||preset==="S04.2") {
    const signed=preset==="S04.2";
    const {rows}=await db.query(`
      WITH pairs AS (
        SELECT a.id, a.run_id, a.dimensions, a.dimensions->>'sample' AS sample,
          (a.dimensions->>'rows')::int AS rows,
          100*(a.value/NULLIF(b.value,0)-1) AS error
        FROM public.observations a
        JOIN public.scientific_runs r ON r.id=a.run_id
        JOIN public.observations b ON b.run_id=a.run_id AND b.metric=a.metric
          AND b.dimensions->>'variant'='full' AND b.dimensions->>'rows'='2048'
          AND (b.dimensions-'variant'-'rows')=(a.dimensions-'variant'-'rows')
        WHERE r.metadata->>'protocol'='spatial_representativeness'
          AND a.metric='mse' AND a.dimensions @> $1::jsonb
          AND a.dimensions->>'rows' IN ('4','16','32') AND b.value>0
          AND a.dimensions->>'sample'=ANY($2::text[])
          AND ($3='' OR a.dimensions->>'requested_ratio'=$3)
      )
      ${signed
        ? "SELECT id,run_id,sample,dimensions,(dimensions->>'requested_ratio')::double precision AS x,error FROM pairs ORDER BY run_id,x"
        : "SELECT run_id,sample,rows AS x,avg(abs(error)) AS error FROM pairs GROUP BY run_id,sample,rows ORDER BY run_id,x"}
    `,[JSON.stringify(figure?.dimensions??{}),samples,ratio]);
    return {points:rows.map(r=>({x:r.x,y:Number(r.error),sample:r.sample,run:r.run_id,
      dimensions:signed?r.dimensions:{sample:r.sample,rows:r.x},id:signed?String(r.id):r.run_id+":"+r.x})),omitted:0,anchor:"mse"};
  }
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
