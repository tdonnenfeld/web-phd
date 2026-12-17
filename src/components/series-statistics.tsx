import {useMemo} from "react";
import {axisName,groupSeries,numericSummary,type Point} from "@/lib/plot-math";

export const format=(value:number|null|undefined)=>value==null?"—":Number(value.toPrecision(5)).toString();

export default function SeriesStatistics({points,x,y,showStats,setShowStats}:{points:Point[];x:string;y:string;showStats:boolean;setShowStats:(value:boolean)=>void}){
  const statistics=useMemo(()=>showStats?groupSeries(points,x,y).flatMap(group=>{
    const summary=numericSummary(group.flatMap(p=>typeof p.y==="number"?[p.y]:[]));
    return summary?[{point:group[0],summary}]:[];
  }):[],[showStats,points,x,y]);

  return <>
        <p><label><input type="checkbox" checked={showStats} onChange={e=>setShowStats(e.target.checked)}/> Summary statistics by series</label></p>
        {showStats&&<><p>Unweighted percentiles of all selected observations, separately by run and scientific condition.</p><div className="table-scroll"><table><thead><tr><th>Sample / run</th><th>Condition</th><th>n</th><th>Min</th><th>P05</th><th>Median</th><th>P95</th><th>Max</th></tr></thead><tbody>
          {statistics.slice(0,100).map(({point,summary},i)=><tr key={i}><td>{point.sample} · {point.run}</td><td>{Object.entries(point.dimensions).filter(([key])=>["codec","stage","input_stage","output_stage","requested_ratio","variant","representation","codec_profile","reference"].includes(key)&&key!==axisName(x)&&(!["bps","actual_ratio","requested_bps"].includes(axisName(x))||key!=="requested_ratio")).map(([k,v])=>k+": "+v).join(" · ")}</td><td>{summary.count}</td><td>{format(summary.min)}</td><td>{format(summary.p05)}</td><td>{format(summary.median)}</td><td>{format(summary.p95)}</td><td>{format(summary.max)}</td></tr>)}
        </tbody></table></div>{statistics.length>100&&<p>First 100 series shown; narrow the filters for the remainder.</p>}</>}
  </>;
}
