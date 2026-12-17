"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {getStudyFigure} from "@/lib/study-figures";
import {explorerPresets} from "@/lib/explorer-presets";
import {axisName,codecComparisons,groupSeries,numericSummary,pointValue,type Point} from "@/lib/plot-math";
import ScientificPlot from "./scientific-plot";

type Options={samples:string[];metrics:string[];dimensions:string[];stages:string[];ratios:string[]};
type Compatible={xAxes?:string[];filters?:Record<string,string>;filterOptions?:Record<string,string[]>} & Pick<Options,"samples"|"metrics"|"stages"|"ratios"> & {x:string;y:string;yAxes:string[];metric:string;stage:string;ratio:string};
const axisLabel=(axis:string)=>{const [,key,protocol]=axis.split(":");return protocol?key+" — "+protocol.replaceAll("_"," "):axisName(axis);};
const metricLabels:Record<string,string>={bps:"Bits/sample",requested_bps:"Target bits/sample",psnr_db:"PSNR (dB)",range_normalized_mse:"Range-normalized MSE",mse:"MSE",slice_mse:"Slice MSE",entropy:"Entropy (bits/sample)",execution_time:"Execution time (s)",nmse_ratio:"Stage NMSE ratio",requested_ratio:"Target compression ratio",actual_ratio:"Achieved compression ratio"};
const label=(axis:string)=>metricLabels[axisName(axis)]??axisName(axis).replaceAll("_"," ");
const groupingKeys=["sample","codec","stage","representation","requested_ratio","input_stage","output_stage","phase","variant","transform","codec_profile","reference","algorithm","normalization","cor_mode","source","scientific_commit","run_id"];
const facetKeys=["sample","stage","requested_ratio","codec","representation","variant","phase"];
const format=(value:number|null|undefined)=>value==null?"—":Number(value.toPrecision(5)).toString();
function download(body:string,type:string,file:string){
  const url=URL.createObjectURL(new Blob([body],{type}));
  const a=document.createElement("a");a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function downloadCsv(rows:unknown[][],file:string){
  const cell=(v:unknown)=>{let s=String(v??"");if(typeof v==="string"&&/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  download(rows.map(row=>row.map(cell).join(",")).join("\n"),"text/csv",file);
}

export default function Visualization({options,study}:{options:Options;study?:string}){
  const figure=study?getStudyFigure(study):undefined;
  const axes=[...options.dimensions.map(d=>"dimension:"+d),...options.metrics.map(m=>"metric:"+m)];
  const [x,setX]=useState(figure?.x??(axes.includes("dimension:bps")?"dimension:bps":axes[0]??""));
  const [y,setY]=useState(figure?.y??(axes.includes("metric:range_normalized_mse")?"metric:range_normalized_mse":axes.find(a=>a.startsWith("metric:"))??""));
  const [samples,setSamples]=useState(options.samples);
  const [stage,setStage]=useState(figure?"":options.stages.includes("reconstruction")?"reconstruction":"");
  const [ratio,setRatio]=useState(figure?.ratio?(options.ratios.includes(figure.ratio)?figure.ratio:options.ratios[0]??""):"");
  const [metric,setMetric]=useState(options.metrics[0]??"");
  const [logX,setLogX]=useState(figure?.logX??false),[logY,setLogY]=useState(figure?.logY??true);
  const [lines,setLines]=useState(figure?.lines??false);
  const [points,setPoints]=useState<Point[]>([]),[omitted,setOmitted]=useState(0);
  const [error,setError]=useState(""),[loading,setLoading]=useState(false);
  const svg=useRef<SVGSVGElement>(null);
  const [filters,setFilters]=useState<Record<string,string>>({});
  const [compatible,setCompatible]=useState<Compatible|null>(null);
  const [resolvedKey,setResolvedKey]=useState("");
  const [optionError,setOptionError]=useState("");
  const [presetId,setPresetId]=useState("");
  const [presetNotice,setPresetNotice]=useState("");
  const pendingPreset=useRef<typeof explorerPresets[number]|undefined>(undefined);
  const resetSamples=useRef(false);
  const [colorBy,setColorBy]=useState("sample");
  const [styleBy,setStyleBy]=useState(figure?.distinguish??"auto");
  const [facetBy,setFacetBy]=useState("");
  const [showStats,setShowStats]=useState(false);
  const [compare,setCompare]=useState(false);
  const [baseline,setBaseline]=useState("kakadu"),[candidate,setCandidate]=useState("mct");
  const [comparisonMode,setComparisonMode]=useState<"difference"|"ratio">("difference");
  const selection=new URLSearchParams({x,y,stage,ratio,metric});
  if(study)selection.set("study",study);else {selection.set("explore","1");selection.set("filters",JSON.stringify(filters));}
  const selectionKey=selection.toString();
  const ready=resolvedKey===selectionKey;

  useEffect(()=>{
    if(ready)return;
    const abort=new AbortController();
    setOptionError("");
    const timeout=setTimeout(()=>{
      fetch("/api/visualizations/meta?"+selectionKey,{signal:abort.signal})
        .then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.error??"Cannot load compatible options");return data as Compatible;})
        .then(data=>{
          if(abort.signal.aborted)return;
          setCompatible(data);if(!study)setFilters(data.filters??{});
          setX(data.x);setY(data.y);setMetric(data.metric);setStage(data.stage);setRatio(data.ratio);
          const reset=resetSamples.current;resetSamples.current=false;
          setSamples(old=>{
            const previous=compatible?.samples??options.samples;
            if(reset||old.length===previous.length&&previous.every(s=>old.includes(s)))return data.samples;
            const kept=old.filter(s=>data.samples.includes(s));
            return kept.length||!old.length?kept:data.samples;
          });
          const preset=pendingPreset.current;pendingPreset.current=undefined;
          if(preset){
            const mismatch=data.x!=="dimension:"+preset.x||data.y!=="metric:"+preset.y;
            const dropped=Object.keys(preset.filters).filter(key=>data.filters?.[key]!==preset.filters[key]);
            if(mismatch){setPresetId("");setPresetNotice("The selected preset has no compatible imported measurements. Showing available axes instead.");}
            else if(dropped.length)setPresetNotice("Unavailable preset filters were not applied: "+dropped.map(key=>key.replaceAll("_"," ")).join(", ")+". Check the selected conditions.");
            else setPresetNotice("");
          }
          const next=new URLSearchParams({x:data.x,y:data.y,stage:data.stage,ratio:data.ratio,metric:data.metric});
          if(study)next.set("study",study);else {next.set("explore","1");next.set("filters",JSON.stringify(data.filters??{}));}
          setResolvedKey(next.toString());
        })
        .catch(e=>{if(!abort.signal.aborted)setOptionError(String(e.message));});
    },120);
    return ()=>{clearTimeout(timeout);abort.abort();};
  },[selectionKey,ready]);

  const available=compatible??options;
  const query=new URLSearchParams({x,y,stage,ratio,metric});
  if(study)query.set("study",study);else {query.set("explore","1");query.set("filters",JSON.stringify(filters));}
  samples.forEach(s=>query.append("sample",s));
  const queryString=query.toString();
  useEffect(()=>{
    const abort=new AbortController();setPoints([]);setOmitted(0);setError("");
    if(!ready||!samples.length||!(figure?axes.includes(x)&&axes.includes(y):compatible?.xAxes?.includes(x)&&compatible.yAxes.includes(y))){setLoading(false);return;}
    setLoading(true);
    const timeout=setTimeout(()=>{
      fetch("/api/visualizations/data?"+queryString,{signal:abort.signal})
        .then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.error??"Query failed");return data;})
        .then(data=>{if(!abort.signal.aborted){setPoints(data.points);setOmitted(data.omitted);setLoading(false);}})
        .catch(e=>{if(!abort.signal.aborted){setError(String(e.message));setLoading(false);}});
    },120);
    return ()=>{clearTimeout(timeout);abort.abort();};
  },[queryString,samples.length,x,y,compatible,ready]);

  const plotted=useMemo(()=>points.filter(p=>(!logX||typeof p.x!=="number"||p.x>0)&&(!logY||typeof p.y!=="number"||p.y>0)),[points,logX,logY]);
  const groups=useMemo(()=>groupingKeys.filter(key=>key==="sample"||key==="run_id"||points.some(p=>pointValue(p,key)!=="(unspecified)")),[points]);
  const color=colorBy&&groups.includes(colorBy)?colorBy:"";
  const automatic=figure?.distinguish||Object.keys(compatible?.filterOptions??{}).find(k=>!filters[k]&&["codec","stage","rows","phase","output_stage","representation","requested_ratio"].includes(k)&&((compatible?.filterOptions?.[k]?.length??0)===2))||"";
  const style=styleBy==="auto"?automatic:groups.includes(styleBy)?styleBy:"";
  const facet=facetKeys.includes(facetBy)&&groups.includes(facetBy)?facetBy:"";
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
  const statistics=useMemo(()=>showStats?groupSeries(points,x,y).flatMap(group=>{
    const summary=numericSummary(group.flatMap(p=>typeof p.y==="number"?[p.y]:[]));
    return summary?[{point:group[0],summary}]:[];
  }):[],[showStats,points,x,y]);

  const applyPreset=(id:string)=>{
    setPresetId(id);setPresetNotice("");
    const preset=explorerPresets.find(p=>p.id===id);
    if(!preset)return;
    pendingPreset.current=preset;resetSamples.current=true;
    setX("dimension:"+preset.x);setY("metric:"+preset.y);setFilters({...preset.filters});setStage("");setRatio("");setMetric("");
    setLogX(preset.logX);setLogY(preset.logY);setLines(preset.lines);
    setColorBy(preset.color);setStyleBy(preset.style);setFacetBy(preset.facet);
    setCompare(false);setShowStats(false);setResolvedKey("");
  };
  const changeAxis=(change:(v:string)=>void,value:string)=>{
    setPresetId("");setPresetNotice("");setCompare(false);change(value);setFilters({});
  };
  const axisSelect=(value:string,change:(v:string)=>void,choices:string[],disabled=false)=><select value={value} disabled={disabled} onChange={e=>changeAxis(change,e.target.value)}><optgroup label="Dimensions">{choices.filter(a=>a.startsWith("dimension:")).map(a=><option key={a} value={a}>{axisName(a)}</option>)}</optgroup><optgroup label="Metrics">{choices.filter(a=>a.startsWith("metric:")).map(a=><option key={a} value={a}>{axisLabel(a)}</option>)}</optgroup></select>;
  const groupingSelect=(value:string,change:(v:string)=>void,choices:string[],auto=false)=><select value={value} onChange={e=>change(e.target.value)}><option value="">None</option>{auto&&<option value="auto">Automatic</option>}{[...new Set([...choices,...(value&&value!=="auto"?[value]:[])])].map(key=><option key={key} value={key}>{key.replaceAll("_"," ")}</option>)}</select>;
  const csv=()=>downloadCsv([["x:"+x,"y:"+(figure?.yLabel??y),"sample","run_id","observation_id","dimensions","provenance"],...points.map(p=>[p.x,p.y,p.sample,p.run,p.id,JSON.stringify(p.dimensions),p.provenance?JSON.stringify(p.provenance):""])],"observations.csv");
  const exportSvg=()=>{if(!svg.current)return;const copy=svg.current.cloneNode(true) as SVGSVGElement;copy.setAttribute("xmlns","http://www.w3.org/2000/svg");copy.setAttribute("width","960");copy.setAttribute("height",String(svg.current.viewBox.baseVal.height));copy.querySelector("[data-chart-hover]")?.remove();download(new XMLSerializer().serializeToString(copy),"image/svg+xml","observations.svg");};
  const printGraph=()=>{
    if(!svg.current)return;
    const frame=document.createElement("iframe");frame.title="Print scientific graph";frame.style.cssText="position:fixed;left:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
    document.body.appendChild(frame);
    const doc=frame.contentDocument,target=frame.contentWindow;
    if(!doc||!target){frame.remove();return;}
    doc.open();doc.write('<!doctype html><html><head><title>Scientific graph</title><style>@page{size:A4 landscape;margin:12mm}body{font:12pt Arial,sans-serif;color:#222;margin:0}h1{font-size:18pt;margin:0 0 8px}p{font-size:10pt;margin:0 0 8px}svg{display:block;width:100%;height:auto;max-height:155mm;print-color-adjust:exact;-webkit-print-color-adjust:exact}</style></head><body></body></html>');doc.close();
    const title=doc.createElement("h1");title.textContent=figure?.title??axisLabel(y)+" vs "+axisName(x);doc.body.appendChild(title);
    const caption=doc.createElement("p");caption.textContent=[study,figure?.description,ratio&&"Requested ratio: "+ratio,...Object.entries(filters).map(([k,v])=>k+": "+v),plotted.length+" observations (SVG may use extrema preview)"].filter(Boolean).join(" · ");doc.body.appendChild(caption);
    const graph=doc.importNode(svg.current,true);graph.querySelector("[data-chart-hover]")?.remove();doc.body.appendChild(graph);
    target.addEventListener("afterprint",()=>frame.remove(),{once:true});target.requestAnimationFrame(()=>{target.focus();target.print();});
  };
  const comparisonCsv=()=>downloadCsv([["sample","run_id","baseline_settings","candidate_settings","achieved_bps","baseline_interpolated","candidate_measured","difference","ratio","bd_rate_linear_percent","bd_quality_min","bd_quality_max"],...comparisons.flatMap(pair=>pair.rows.map(row=>[pair.sample,pair.run,JSON.stringify(pair.baseline),JSON.stringify(pair.candidate),row.rate,row.baseline,row.candidate,row.difference,row.ratio,pair.bd?.percent,pair.bd?.low,pair.bd?.high]))],"matched-rate-comparison.csv");

  return <section style={{marginBottom:32}}>
    <h2>{figure?.title??"Visualization"}</h2>
    {figure&&<p>{figure.description}</p>}
    {figure&&(!options.samples.length||!axes.includes(x)||!axes.includes(y))?<p>No matching measurements imported into the database yet.</p>:<>
      {!figure&&<p><label>Experiment preset <select value={presetId} onChange={e=>applyPreset(e.target.value)}><option value="">Custom</option>{explorerPresets.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label></p>}
      {presetNotice&&<p role="status">{presetNotice}</p>}
      <div style={{display:"flex",flexWrap:"wrap",gap:12,alignItems:"center"}}>
        {!figure&&<><label>X axis {axisSelect(x,setX,compatible?.xAxes??[],!ready)}</label><label>Y axis {axisSelect(y,setY,compatible?.yAxes??[],!ready)}</label></>}
        {x.startsWith("dimension:")&&y.startsWith("dimension:")&&<label>Source metric <select value={metric} disabled={!ready} onChange={e=>setMetric(e.target.value)}>{available.metrics.map(m=><option key={m}>{m}</option>)}</select></label>}
        <details style={{position:"relative"}}><summary>Samples ({samples.length}/{available.samples.length})</summary>
          <div style={{padding:8,border:"1px solid currentColor",maxHeight:220,overflow:"auto"}}>
            <button type="button" disabled={!ready} onClick={()=>setSamples(available.samples)}>All</button>{" "}<button type="button" disabled={!ready} onClick={()=>setSamples([])}>Clear</button>
            {available.samples.map(s=><label key={s} style={{display:"block"}}><input type="checkbox" checked={samples.includes(s)} disabled={!ready} onChange={e=>setSamples(old=>e.target.checked?[...old,s]:old.filter(v=>v!==s))}/> {s}</label>)}
          </div>
        </details>
        {(figure&&figure.ratio!==undefined)&&<label>Ratio <select value={ratio} disabled={!ready} onChange={e=>setRatio(e.target.value)}>{figure.ratio===""&&<option value="">All</option>}{available.ratios.map(r=><option key={r}>{r}</option>)}</select></label>}
      </div>
      {!figure&&Object.keys(compatible?.filterOptions??{}).length>0&&<details style={{margin:"12px 0"}}>
        <summary>Scientific filters ({Object.keys(filters).length} active)</summary>
        <div style={{display:"flex",flexWrap:"wrap",gap:12,alignItems:"center",padding:"8px 0"}}>
          {Object.entries(compatible?.filterOptions??{}).map(([key,values])=><label key={key}>{key.replaceAll("_"," ")} <select style={{maxWidth:"260px"}} value={filters[key]??""} disabled={!ready} onChange={e=>{setPresetId("");setPresetNotice("");setFilters(old=>({...old,[key]:e.target.value}));}}>{!(key==="stage"&&axisName(y)==="mse")&&<option value="">All</option>}{values.map(value=><option key={value}>{value}</option>)}</select></label>)}
          <button type="button" disabled={!ready} onClick={()=>{setFilters({});setPresetId("");setPresetNotice("");}}>Reset filters</button>
        </div>
      </details>}
      {!figure&&Object.keys(filters).length>0&&<p style={{fontSize:".85em",overflowWrap:"anywhere"}}>{Object.entries(filters).map(([key,value])=>key.replaceAll("_"," ")+": "+value).join(" · ")}</p>}
      <div style={{display:"flex",flexWrap:"wrap",gap:12,alignItems:"center",margin:"12px 0"}}>
        <label><input type="checkbox" checked={logX} onChange={e=>setLogX(e.target.checked)}/> Log X</label>
        <label><input type="checkbox" checked={logY} onChange={e=>setLogY(e.target.checked)}/> Log Y</label>
        <label><input type="checkbox" checked={lines} onChange={e=>setLines(e.target.checked)}/> Connect points</label>
        <label>Color by {groupingSelect(colorBy,setColorBy,groups)}</label>
        <label>Line style by {groupingSelect(styleBy,setStyleBy,groups,true)}</label>
        <label>Panels by {groupingSelect(facetBy,setFacetBy,facetKeys.filter(key=>groups.includes(key)))}</label>
      </div>
      {optionError?<p role="alert">{optionError}</p>:!ready?<p>Loading compatible options…</p>:loading?<p>Loading observations…</p>:error?<p role="alert">{error}</p>:!plotted.length?<p>No plottable observations. Check axes, samples, filters and log scales.</p>:<>
        <p>{plotted.length.toLocaleString()} points · {omitted} unmatched/missing · {points.length-plotted.length} excluded by log scale</p>
        <ScientificPlot points={plotted} x={x} y={y} xLabel={label(x)} yLabel={figure?.yLabel??label(y)} logX={logX} logY={logY} lines={lines} colorBy={color} styleBy={style} facetBy={facet} benchmark={axisName(y)==="nmse_ratio"?1:undefined} svgRef={svg}/>
        <button onClick={csv}>Export all CSV</button>{" "}<button onClick={exportSvg}>Export SVG</button>{" "}<button type="button" onClick={printGraph}>Print graph</button>
        <p><label><input type="checkbox" checked={showStats} onChange={e=>setShowStats(e.target.checked)}/> Summary statistics by series</label></p>
        {showStats&&<><p>Unweighted percentiles of all selected observations, separately by run and scientific condition.</p><div className="table-scroll"><table><thead><tr><th>Sample / run</th><th>Condition</th><th>n</th><th>Min</th><th>P05</th><th>Median</th><th>P95</th><th>Max</th></tr></thead><tbody>
          {statistics.slice(0,100).map(({point,summary},i)=><tr key={i}><td>{point.sample} · {point.run}</td><td>{Object.entries(point.dimensions).filter(([key])=>["codec","stage","input_stage","output_stage","requested_ratio","variant","representation","codec_profile","reference"].includes(key)&&key!==axisName(x)&&(!["bps","actual_ratio","requested_bps"].includes(axisName(x))||key!=="requested_ratio")).map(([k,v])=>k+": "+v).join(" · ")}</td><td>{summary.count}</td><td>{format(summary.min)}</td><td>{format(summary.p05)}</td><td>{format(summary.median)}</td><td>{format(summary.p95)}</td><td>{format(summary.max)}</td></tr>)}
        </tbody></table></div>{statistics.length>100&&<p>First 100 series shown; narrow the filters for the remainder.</p>}</>}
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
      </>}
    </>}
  </section>;
}
