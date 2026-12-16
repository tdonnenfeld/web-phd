"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {getStudyFigure} from "@/lib/study-figures";

type Options={samples:string[];metrics:string[];dimensions:string[];stages:string[];ratios:string[]};
type Compatible={xAxes?:string[];filters?:Record<string,string>;filterOptions?:Record<string,string[]>} & Pick<Options,'samples'|'metrics'|'stages'|'ratios'> & {x:string;y:string;yAxes:string[];metric:string;stage:string;ratio:string};
type Point={x:number|string|boolean;y:number|string|boolean;sample:string;run:string;id:string;dimensions:Record<string,unknown>};
const colors=["#2563eb","#dc2626","#059669","#9333ea","#d97706","#0891b2","#db2777","#64748b"];
const name=(axis:string)=>axis.split(":")[1]??axis;
const axisLabel=(axis:string)=>{const [,key,protocol]=axis.split(":");return protocol?key+" — "+protocol.replaceAll("_"," "):name(axis);};
function download(body:string,type:string,file:string){
  const url=URL.createObjectURL(new Blob([body],{type}));
  const a=document.createElement("a");a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function coordinate(values:Point["x"][],log:boolean,order:string[]=[]){
  const numeric=values.every(v=>typeof v==="number");
  const categories=[...new Set(values.map(String))].sort((a,b)=>{
    const rank=(v:string)=>order.includes(v)?order.indexOf(v):order.length;
    return rank(a)-rank(b)||a.localeCompare(b,undefined,{numeric:true});
  });
  const transform=(v:Point["x"])=>numeric?(log?Math.log10(Number(v)):Number(v)):categories.indexOf(String(v));
  const nums=values.map(transform).filter(Number.isFinite);
  let min=Infinity,max=-Infinity;for(const n of nums){min=Math.min(min,n);max=Math.max(max,n);}
  if(!nums.length){min=0;max=1;}if(min===max){min-=numeric?Math.abs(min)*.05||.5:.5;max+=numeric?Math.abs(max)*.05||.5:.5;}
  const ticks=numeric?Array.from({length:6},(_,i)=>{const v=min+(max-min)*i/5;return {v,label:Number((log?10**v:v).toPrecision(4)).toString()};}):categories.map((label,v)=>({v,label})).filter((_,i)=>i%Math.max(1,Math.ceil(categories.length/10))===0);
  return {position:(v:Point["x"])=>(transform(v)-min)/(max-min),ticks:ticks.map(t=>({...t,p:(t.v-min)/(max-min)})),numeric};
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
  const [hover,setHover]=useState<Point|null>(null);
  const svg=useRef<SVGSVGElement>(null);
  const [filters,setFilters]=useState<Record<string,string>>({});
  const [compatible,setCompatible]=useState<Compatible|null>(null);
  const [resolvedKey,setResolvedKey]=useState("");
  const [optionError,setOptionError]=useState("");
  const selection=new URLSearchParams({x,y,stage,ratio,metric});
  if(study)selection.set("study",study);else {selection.set("explore","1");selection.set("filters",JSON.stringify(filters));}
  const selectionKey=selection.toString();
  const ready=resolvedKey===selectionKey;
  useEffect(()=>{
    if(ready)return;
    const abort=new AbortController();
    setOptionError("");
    fetch("/api/visualizations/meta?"+selectionKey,{signal:abort.signal})
      .then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.error??"Cannot load compatible options");return data as Compatible;})
      .then(data=>{
        if(abort.signal.aborted)return;
        setCompatible(data);if(!study)setFilters(data.filters??{});
        setX(data.x);setY(data.y);setMetric(data.metric);setStage(data.stage);setRatio(data.ratio);
        setSamples(old=>{
          const previous=compatible?.samples??options.samples;
          if(old.length===previous.length&&previous.every(s=>old.includes(s)))return data.samples;
          const kept=old.filter(s=>data.samples.includes(s));
          return kept.length||!old.length?kept:data.samples;
        });
        const next=new URLSearchParams({x:data.x,y:data.y,stage:data.stage,ratio:data.ratio,metric:data.metric});
        if(study)next.set("study",study);else {next.set("explore","1");next.set("filters",JSON.stringify(data.filters??{}));}
        setResolvedKey(next.toString());
      })
      .catch(e=>{if(!abort.signal.aborted)setOptionError(String(e.message));});
    return ()=>abort.abort();
  },[selectionKey,ready]);
  const available=compatible??options;
  const query=new URLSearchParams({x,y,stage,ratio,metric});
  if(study)query.set("study",study);else {query.set("explore","1");query.set("filters",JSON.stringify(filters));}
  samples.forEach(s=>query.append("sample",s));
  const queryString=query.toString();
  useEffect(()=>{
    const abort=new AbortController();setHover(null);setPoints([]);setOmitted(0);setError("");
    if(!ready||!samples.length||!(figure?axes.includes(x)&&axes.includes(y):compatible?.xAxes?.includes(x)&&compatible.yAxes.includes(y))){setLoading(false);return;}
    setLoading(true);
    fetch("/api/visualizations/data?"+queryString,{signal:abort.signal})
      .then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.error??"Query failed");return data;})
      .then(data=>{if(!abort.signal.aborted){setPoints(data.points);setOmitted(data.omitted);setLoading(false);}})
      .catch(e=>{if(!abort.signal.aborted){setError(String(e.message));setLoading(false);}});
    return ()=>abort.abort();
  },[queryString,samples.length,x,y,compatible,ready]);
  const plotted=useMemo(()=>points.filter(p=>(!logX||typeof p.x!=="number"||p.x>0)&&(!logY||typeof p.y!=="number"||p.y>0)),[points,logX,logY]);
  const cx=coordinate(plotted.map(p=>p.x),logX,figure?.order),cy=coordinate(plotted.map(p=>p.y),logY);
  const left=100,right=940,top=24,bottom=420;
  const px=(p:Point)=>left+cx.position(p.x)*(right-left),py=(p:Point)=>bottom-cy.position(p.y)*(bottom-top);
  const color=(s:string)=>colors[options.samples.indexOf(s)%colors.length]??colors[0];
  const distinguish=figure?.distinguish||(!figure?Object.keys(compatible?.filterOptions??{}).find(k=>!filters[k]&&["codec","stage","rows","phase","output_stage","representation","requested_ratio"].includes(k)&&((compatible?.filterOptions?.[k]?.length??0)===2))??"":"");
  const styleValue=(p:Point)=>distinguish?String(p.dimensions[distinguish]??"unspecified"):"";
  const styles=[...new Set(plotted.map(styleValue))].sort();
  const alternate=(p:Point)=>styles.indexOf(styleValue(p))%2===1;
  const visibleSamples=options.samples.filter(s=>plotted.some(p=>p.sample===s));
  const sampleLegendRows=Math.ceil(visibleSamples.length/4);
  const figureHeight=490+sampleLegendRows*22+(distinguish?24:0);
  const series=new Map<string,Point[]>();
  for(const p of plotted){
    // Separate runs and experimental conditions. Rate coordinates vary together.
    const dims={...p.dimensions};
    for(const a of [x,y]){delete dims[name(a)];if(["bps","actual_ratio","requested_ratio","requested_bps"].includes(name(a)))for(const k of ["bps","actual_ratio","requested_ratio","requested_bps"])delete dims[k];}
    const key=JSON.stringify([p.sample,p.run,Object.entries(dims).sort(([a],[b])=>a.localeCompare(b))]);
    const group=series.get(key)??[];group.push(p);series.set(key,group);
  }
  const csv=()=>{const cell=(v:unknown)=>{let s=String(v??"");if(typeof v==="string"&&/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
    download([["x:"+x,"y:"+(figure?.yLabel??y),"sample","run_id","observation_id","dimensions"].map(cell).join(","),...plotted.map(p=>[p.x,p.y,p.sample,p.run,p.id,JSON.stringify(p.dimensions)].map(cell).join(","))].join("\n"),"text/csv","observations.csv");};
  const exportSvg=()=>{if(!svg.current)return;const copy=svg.current.cloneNode(true) as SVGSVGElement;copy.setAttribute("xmlns","http://www.w3.org/2000/svg");copy.setAttribute("width","960");copy.setAttribute("height",String(figureHeight));download(new XMLSerializer().serializeToString(copy),"image/svg+xml","observations.svg");};
  const printGraph=()=>{
    if(!svg.current)return;
    const frame=document.createElement("iframe");
    frame.title="Print scientific graph";
    frame.style.cssText="position:fixed;left:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
    document.body.appendChild(frame);
    const doc=frame.contentDocument, target=frame.contentWindow;
    if(!doc||!target){frame.remove();return;}
    doc.open();
    doc.write('<!doctype html><html><head><title>Scientific graph</title><style>@page{size:A4 landscape;margin:12mm}body{font:12pt Arial,sans-serif;color:#222;margin:0}h1{font-size:18pt;margin:0 0 8px}p{font-size:10pt;margin:0 0 8px}svg{display:block;width:100%;height:auto;max-height:155mm;print-color-adjust:exact;-webkit-print-color-adjust:exact}</style></head><body></body></html>');
    doc.close();
    const title=doc.createElement("h1");
    title.textContent=figure?.title??axisLabel(y)+" vs "+name(x);
    doc.body.appendChild(title);
    const caption=doc.createElement("p");
    caption.textContent=[study,figure?.description,stage&&"Stage: "+stage,ratio&&"Requested ratio: "+ratio,plotted.length+" plotted observations"].filter(Boolean).join(" · ");
    doc.body.appendChild(caption);
    const graph=doc.importNode(svg.current,true);
    graph.querySelector("[data-chart-hover]")?.remove();
    doc.body.appendChild(graph);
    target.addEventListener("afterprint",()=>frame.remove(),{once:true});
    target.requestAnimationFrame(()=>{target.focus();target.print();});
  };
  const axisSelect=(value:string,change:(v:string)=>void,choices:string[],disabled=false)=><select value={value} disabled={disabled} onChange={e=>change(e.target.value)}><optgroup label="Dimensions">{choices.filter(a=>a.startsWith("dimension:")).map(a=><option key={a} value={a}>{name(a)}</option>)}</optgroup><optgroup label="Metrics">{choices.filter(a=>a.startsWith("metric:")).map(a=><option key={a} value={a}>{axisLabel(a)}</option>)}</optgroup></select>;
  return <section style={{marginBottom:32}}>
    <h2>{figure?.title??"Visualization"}</h2>
    {figure&&<p>{figure.description}</p>}
    {figure&&(!options.samples.length||!axes.includes(x)||!axes.includes(y))?<p>No matching measurements imported into the database yet.</p>:<>
    <div style={{display:"flex",flexWrap:"wrap",gap:12,alignItems:"center"}}>
      {!figure&&<><label>X axis {axisSelect(x,v=>{setX(v);setFilters({});},compatible?.xAxes??[],!ready)}</label><label>Y axis {axisSelect(y,v=>{setY(v);setFilters({});},compatible?.yAxes??[],!ready)}</label></>}
      {x.startsWith("dimension:")&&y.startsWith("dimension:")&&<label>Source metric <select value={metric} disabled={!ready} onChange={e=>setMetric(e.target.value)}>{available.metrics.map(m=><option key={m}>{m}</option>)}</select></label>}
      <details style={{position:"relative"}}><summary>Samples ({samples.length}/{available.samples.length})</summary>
        <div style={{padding:8,border:"1px solid currentColor",maxHeight:220,overflow:"auto"}}>
          <button type="button" disabled={!ready} onClick={()=>setSamples(available.samples)}>All</button>{" "}<button type="button" disabled={!ready} onClick={()=>setSamples([])}>Clear</button>
          {available.samples.map(s=><label key={s} style={{display:"block"}}><input type="checkbox" checked={samples.includes(s)} disabled={!ready} onChange={e=>setSamples(old=>e.target.checked?[...old,s]:old.filter(v=>v!==s))}/> {s}</label>)}
        </div></details>
      {!figure&&Object.entries(compatible?.filterOptions??{}).map(([key,values])=><label key={key}>{key.replaceAll("_"," ")} <select value={filters[key]??""} disabled={!ready} onChange={e=>setFilters(old=>({...old,[key]:e.target.value}))}>{!(key==="stage"&&name(y)==="mse")&&<option value="">All</option>}{values.map(value=><option key={value}>{value}</option>)}</select></label>)}
      {(figure&&figure.ratio!==undefined)&&<label>Ratio <select value={ratio} disabled={!ready} onChange={e=>setRatio(e.target.value)}>{(!figure||figure.ratio==="")&&<option value="">All</option>}{available.ratios.map(r=><option key={r}>{r}</option>)}</select></label>}
      <label><input type="checkbox" checked={logX} onChange={e=>setLogX(e.target.checked)}/> Log X</label>
      <label><input type="checkbox" checked={logY} onChange={e=>setLogY(e.target.checked)}/> Log Y</label>
      <label><input type="checkbox" checked={lines} onChange={e=>setLines(e.target.checked)}/> Connect points</label>
    </div>
    {optionError?<p role="alert">{optionError}</p>:!ready?<p>Loading compatible options…</p>:loading?<p>Loading observations…</p>:error?<p role="alert">{error}</p>:!plotted.length?<p>No plottable observations. Check axes, samples, filters and log scales.</p>:<>
      <p>{plotted.length.toLocaleString()} points · {omitted} unmatched/missing · {points.length-plotted.length} excluded by log scale</p>
      <svg ref={svg} viewBox={`0 0 960 ${figureHeight}`} style={{width:"100%",height:"auto",background:"#fff",color:"#222"}} xmlns="http://www.w3.org/2000/svg"
        onPointerMove={e=>{const rect=e.currentTarget.getBoundingClientRect();const xx=(e.clientX-rect.left)*960/rect.width,yy=(e.clientY-rect.top)*figureHeight/rect.height;let best:Point|null=null,d=100;for(const p of plotted){const q=(px(p)-xx)**2+(py(p)-yy)**2;if(q<d){best=p;d=q;}}setHover(best);}} onPointerLeave={()=>setHover(null)}>
        <rect width="960" height={figureHeight} fill="white"/>
        {cx.ticks.map(t=><g key={t.v}><line x1={left+t.p*(right-left)} x2={left+t.p*(right-left)} y1={top} y2={bottom} stroke="#ddd"/><text x={left+t.p*(right-left)} y={bottom+18} textAnchor="middle" fontSize="11" fill="#222">{t.label}</text></g>)}
        {cy.ticks.map(t=><g key={t.v}><line x1={left} x2={right} y1={bottom-t.p*(bottom-top)} y2={bottom-t.p*(bottom-top)} stroke="#ddd"/><text x={left-8} y={bottom-t.p*(bottom-top)+4} textAnchor="end" fontSize="11" fill="#222">{t.label}</text></g>)}
        <path d={`M${left} ${top}V${bottom}H${right}`} fill="none" stroke="#222"/>
        <text x={(left+right)/2} y="465" textAnchor="middle" fill="#222">{name(x)}{logX&&cx.numeric?" (log)":""}</text>
        <text transform="translate(18 222) rotate(-90)" textAnchor="middle" fill="#222">{figure?.yLabel??name(y)}{logY&&cy.numeric?" (log)":""}</text>
        {Array.from(series.entries()).map(([key,group])=>{
          const ordered=[...group].sort((a,b)=>px(a)-px(b));const unique=new Set(group.map(p=>p.x)).size===group.length;
          return <g key={key} stroke={color(group[0].sample)} fill="none">
            {lines&&unique&&(cx.numeric||Boolean(figure?.order))&&<polyline points={ordered.map(p=>px(p)+","+py(p)).join(" ")} strokeWidth="1.5" strokeDasharray={alternate(group[0])?"6 4":undefined}/>}
            <path d={group.map(p=>`M${px(p).toFixed(2)} ${py(p).toFixed(2)}h0.01`).join(" ")} strokeWidth="4" strokeLinecap="round" opacity=".8"/>
            {alternate(group[0])&&<path d={group.map(p=>`M${(px(p)-4).toFixed(2)} ${(py(p)-4).toFixed(2)}h8v8h-8z`).join(" ")} strokeWidth="1" fill="white"/>}
          </g>;
        })}
        {hover&&<circle data-chart-hover="" cx={px(hover)} cy={py(hover)} r="6" fill="none" stroke="#222"/>}
        {visibleSamples.map((s,i)=><g key={s} transform={`translate(${left+(i%4)*210} ${489+Math.floor(i/4)*22})`}>
          <circle r="4" fill={color(s)}/><text x="12" y="4" fontSize="12" fill="#222">{s}</text>
        </g>)}
        {distinguish&&styles.map((s,i)=><g key={s} transform={`translate(${left+i*210} ${489+sampleLegendRows*22})`}>
          <line x1="0" x2="24" stroke="#222" strokeDasharray={i%2===1?"6 4":undefined}/>
          {i%2===1?<rect x="9" y="-3" width="6" height="6" stroke="#222" fill="white"/>:<circle cx="12" r="3" fill="#222"/>}
          <text x="32" y="4" fontSize="12" fill="#222">{s}</text>
        </g>)}
      </svg>
      <p style={{minHeight:24}}>{hover?`${hover.sample} · ${name(x)}=${hover.x} · ${figure?.yLabel??name(y)}=${hover.y} · ${Object.entries(hover.dimensions).filter(([k])=>Object.hasOwn(compatible?.filterOptions??{},k)).map(([k,v])=>k+"="+v).join(" · ")} · ${hover.run}`:"Hover over a point for its value and run."}</p>
      <button onClick={csv}>Export CSV</button>{" "}<button onClick={exportSvg}>Export SVG</button>{" "}<button type="button" onClick={printGraph}>Print graph</button>
    </>}
    </>}
  </section>;
}
