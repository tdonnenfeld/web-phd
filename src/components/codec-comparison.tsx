import {useMemo,useState} from "react";
import {axisName,codecComparisons,type Point} from "@/lib/plot-math";
import ScientificPlot from "./scientific-plot";
import {format} from "./series-statistics";

export function download(body:string,type:string,file:string){
  const url=URL.createObjectURL(new Blob([body],{type}));
  const a=document.createElement("a");a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function downloadCsv(rows:unknown[][],file:string){
  const cell=(v:unknown)=>{let s=String(v??"");if(typeof v==="string"&&/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  download(rows.map(row=>row.map(cell).join(",")).join("\n"),"text/csv",file);
}


export default function CodecComparison({points,x,y,facet,compare,setCompare,label}:{points:Point[];x:string;y:string;facet:string;compare:boolean;setCompare:(value:boolean)=>void;label:(axis:string)=>string}){
  const [baseline,setBaseline]=useState("kakadu"),[candidate,setCandidate]=useState("mct");
  const [comparisonMode,setComparisonMode]=useState<"difference"|"ratio">("difference");
  const codecs=useMemo(()=>[...new Set(points.flatMap(p=>typeof p.dimensions.codec==="string"?[p.dimensions.codec]:[]))].sort(),[points]);
  const comparisonAvailable=axisName(x)==="bps"&&["psnr_db","mse","range_normalized_mse"].includes(axisName(y))&&codecs.length>1;
  const selectedBaseline=codecs.includes(baseline)?baseline:codecs[0]??"";
  const selectedCandidate=codecs.includes(candidate)&&candidate!==selectedBaseline?candidate:codecs.find(c=>c!==selectedBaseline)??"";
  const comparisons=useMemo(()=>compare&&comparisonAvailable?codecComparisons(points,selectedBaseline,selectedCandidate,x,y):[],[compare,comparisonAvailable,points,selectedBaseline,selectedCandidate,x,y]);
  const effectiveComparisonMode=axisName(y)==="psnr_db"?"difference":comparisonMode;
  const comparisonPoints=useMemo(()=>comparisons.flatMap((pair,i)=>pair.rows.flatMap((row,j)=>{
    const value=row[effectiveComparisonMode];
    return typeof value==="number"&&Number.isFinite(value)?[{x:row.rate,y:value,sample:pair.sample,run:pair.run,id:`${i}:${j}`,dimensions:{sample:pair.sample,pair:i}} satisfies Point]:[];
  })),[comparisons,effectiveComparisonMode]);
  const comparisonCsv=()=>downloadCsv([["sample","run_id","baseline_settings","candidate_settings","achieved_bps","baseline_interpolated","candidate_measured","difference","ratio","bd_rate_linear_percent","bd_quality_min","bd_quality_max"],...comparisons.flatMap(pair=>pair.rows.map(row=>[pair.sample,pair.run,JSON.stringify(pair.baseline),JSON.stringify(pair.candidate),row.rate,row.baseline,row.candidate,row.difference,row.ratio,pair.bd?.percent,pair.bd?.low,pair.bd?.high]))],"matched-rate-comparison.csv");

  return <>
        {comparisonAvailable&&<p><label><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/> Compare codecs at matched bitrate</label></p>}
        {compare&&comparisonAvailable&&<section style={{marginTop:16}}>
          <h3>Matched-rate codec comparison</h3>
          <p>Same sample, run and non-codec conditions only. Baseline is interpolated linearly in log bitrate; no extrapolation or automatic averaging. Positive differences favor the candidate for PSNR, negative differences for error metrics.</p>
          <div style={{display:"flex",flexWrap:"wrap",gap:12}}>
            <label>Baseline <select value={selectedBaseline} onChange={e=>setBaseline(e.target.value)}>{codecs.map(c=><option key={c}>{c}</option>)}</select></label>
            <label>Candidate <select value={selectedCandidate} onChange={e=>setCandidate(e.target.value)}>{codecs.filter(c=>c!==selectedBaseline).map(c=><option key={c}>{c}</option>)}</select></label>
            <label>Measure <select value={effectiveComparisonMode} onChange={e=>setComparisonMode(e.target.value as "difference"|"ratio")}><option value="difference">Candidate − baseline</option>{axisName(y)!=="psnr_db"&&<option value="ratio">Candidate / baseline</option>}</select></label>
          </div>
          {!comparisons.length?<p>No unambiguous matched curves. Select a single setting for each codec, with overlapping achieved rates.</p>:<>
            {comparisonPoints.length>0&&<ScientificPlot points={comparisonPoints} x={x} y="metric:comparison" xLabel="Achieved bits/sample" yLabel={effectiveComparisonMode==="ratio"?"Candidate / baseline":"Candidate − baseline ("+label(y)+")"} logX={true} logY={false} lines={true} colorBy="sample" styleBy="" facetBy={facet==="sample"?"sample":""} benchmark={effectiveComparisonMode==="ratio"?1:0}/>}
            {axisName(y)==="psnr_db"&&<><h4>BD-rate (piecewise-linear integration)</h4><p>Negative values mean fewer bits at equal PSNR. Requires four strictly monotonic achieved-rate points per curve and overlapping quality. Not a cubic-interpolation BD-rate implementation.</p><div className="table-scroll"><table><thead><tr><th>Sample</th><th>Run</th><th>Common PSNR (dB)</th><th>BD-rate</th></tr></thead><tbody>{comparisons.map((pair,i)=><tr key={i}><td>{pair.sample}</td><td>{pair.run}</td><td>{pair.bd?format(pair.bd.low)+"–"+format(pair.bd.high):"—"}</td><td>{pair.bd?format(pair.bd.percent)+"%":"Unavailable"}</td></tr>)}</tbody></table></div></>}
            <button type="button" onClick={comparisonCsv}>Export matched-rate CSV</button>
          </>}
        </section>}
  </>;
}
