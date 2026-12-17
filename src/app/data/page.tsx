import {db} from "@/lib/db";
import {visualizationOptions} from "@/lib/visualizations";
import Visualization from "@/components/visualization";

export const dynamic = "force-dynamic";
export default async function DataPage({searchParams}: {
  searchParams: Promise<{metric?: string; sample?: string; stage?: string; page?: string; raw?: string}>;
}) {
  const params=await searchParams;
  const metric=typeof params.metric==="string"?params.metric:"range_normalized_mse";
  const sample=typeof params.sample==="string"?params.sample:"";
  const stage=typeof params.stage==="string"?params.stage:"";
  const page=Math.min(100000,Math.max(1,Number.parseInt(params.page??"1",10)||1));
  try {
    const options=await visualizationOptions();
    const showRaw=params.raw==="1"||["metric","sample","stage","page"].some(key=>Object.hasOwn(params,key));
    if(!showRaw)return <>
      <h1>Data</h1>
      <p>Results across all runs. Each measurement retains its provenance; repetitions are not automatically averaged.</p>
      <Visualization options={options}/>
      <h2>Raw observations</h2>
      <p><a href="/data?raw=1#raw-observations">Open raw observations</a> (loaded on demand).</p>
    </>;
    const {rows: metrics}=await db.query("SELECT metric,unit,definition FROM public.metric_definitions ORDER BY metric");
    const filters=JSON.stringify({...sample&&{sample},...stage&&{stage}});
    const {rows:[count]}=await db.query("SELECT count(*)::int AS n FROM public.observations WHERE metric=$1 AND dimensions @> $2::jsonb",[metric,filters]);
    const {rows}=await db.query(`
      SELECT id, value, dimensions, run_id FROM public.observations
      WHERE metric=$1 AND dimensions @> $2::jsonb
      ORDER BY dimensions->>'sample', dimensions->>'stage', dimensions->'requested_ratio', dimensions->'slice', id
      LIMIT 100 OFFSET $3`,[metric,filters,(page-1)*100]);
    const columns=[...new Set(rows.flatMap(r=>Object.keys(r.dimensions)))].sort();
    const definition=metrics.find(m=>m.metric===metric);
    const link=(p:number)=>"/data?"+new URLSearchParams({metric,sample,stage,page:String(p)});
    return <>
      <h1>Data</h1>
      <p>Results across all runs. Each measurement retains its provenance; repetitions are not automatically averaged.</p>
      <Visualization options={options}/>
      <h2 id="raw-observations">Raw observations</h2>
      <p><a href="/data">Hide raw observations</a></p>
      <form method="get" action="/data">
        <label>Metric <select name="metric" defaultValue={metric}>
          {metrics.map(m=><option key={m.metric}>{m.metric}</option>)}
        </select></label>{" "}
        <label>Sample <input name="sample" defaultValue={sample} placeholder="All samples"/></label>{" "}
        <label>Stage <input name="stage" defaultValue={stage} placeholder="All stages"/></label>{" "}
        <button type="submit">Filter</button>
      </form>
      {definition&&<p>{definition.definition} ({definition.unit})</p>}
      <p>{count.n} observations · page {page}</p>
      <div className="table-scroll"><table><thead><tr>
        {columns.map(k=><th key={k}>{k}</th>)}<th>Value</th><th>Source run</th>
      </tr></thead><tbody>{rows.map(r=><tr key={r.id}>
        {columns.map(k=><td key={k}>{r.dimensions[k]===undefined?"—":String(r.dimensions[k])}</td>)}
        <td>{String(r.value)}</td><td>{r.run_id}</td>
      </tr>)}</tbody></table></div>
      <nav>{page>1&&<a href={link(page-1)}>Previous</a>}
        {page*100<count.n&&<a href={link(page+1)}>Next</a>}</nav>
    </>;
  } catch {
    return <><h1>Data</h1><p>Database unavailable. Check DATABASE_URL and run db:init.</p></>;
  }
}
