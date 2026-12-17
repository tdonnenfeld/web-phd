"use client";
import {useMemo,useState,type RefObject} from "react";
import {axisName,groupSeries,pointValue,previewPoints,stageOrder,variantOrder,type AxisValue,type Point} from "@/lib/plot-math";

const palette=["#2563eb","#dc2626","#059669","#9333ea","#d97706","#0891b2","#db2777","#64748b","#4d7c0f","#be123c","#0369a1","#7c2d12"];
const dashes=["","6 4","2 3","9 3 2 3","12 4","3 5"];
const unique=(values:string[])=>[...new Set(values)].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
const short=(label:string,max=34)=>label.length>max?label.slice(0,max-1)+"…":label;
const orderFor=(axis:string)=>["stage","input_stage","output_stage"].includes(axisName(axis))?stageOrder:axisName(axis)==="variant"?variantOrder:[];

function coordinate(values:AxisValue[],log:boolean,order:string[]=[],tickCount=5){
  const numeric=values.every(v=>typeof v==="number");
  const categories=numeric?[]:unique(values.map(String)).sort((a,b)=>{
    const rank=(v:string)=>order.includes(v.toLowerCase())?order.indexOf(v.toLowerCase()):order.length;
    return rank(a)-rank(b)||a.localeCompare(b,undefined,{numeric:true});
  });
  const indices=new Map(categories.map((v,i)=>[v,i]));
  const transform=(v:AxisValue)=>numeric?(log?Math.log10(Number(v)):Number(v)):indices.get(String(v))??0;
  let min=Infinity,max=-Infinity;
  for(const value of values){const n=transform(value);if(Number.isFinite(n)){min=Math.min(min,n);max=Math.max(max,n);}}
  if(!Number.isFinite(min)){min=0;max=1;}
  if(min===max){const pad=numeric&&!log?Math.abs(min)*.05||.5:.5;min-=pad;max+=pad;}
  const ticks=numeric?Array.from({length:tickCount+1},(_,i)=>{const v=min+(max-min)*i/tickCount;return {v,label:Number((log?10**v:v).toPrecision(3)).toString()};})
    :categories.map((label,v)=>({v,label})).filter((_,i)=>i%Math.max(1,Math.ceil(categories.length/8))===0);
  return {position:(v:AxisValue)=>(transform(v)-min)/(max-min),ticks:ticks.map(t=>({...t,p:(t.v-min)/(max-min)})),numeric};
}
type Props={points:Point[];x:string;y:string;xLabel?:string;yLabel?:string;logX:boolean;logY:boolean;lines:boolean;colorBy:string;styleBy:string;facetBy:string;benchmark?:number;svgRef?:RefObject<SVGSVGElement|null>;};
type Pixel={x:number;y:number;point:Point};
const cellKey=(x:number,y:number)=>Math.floor(x/16)+":"+Math.floor(y/16);
export default function ScientificPlot({points,x,y,xLabel,yLabel,logX,logY,lines,colorBy,styleBy,facetBy,benchmark,svgRef}:Props){
  const [hover,setHover]=useState<Pixel|null>(null);
  const model=useMemo(()=>{
    const facets=facetBy?unique(points.map(p=>pointValue(p,facetBy))):[""];
    const overflow=facets.length>12;
    const panels=overflow?[""]:facets;
    const multi=panels.length>1;
    const columns=multi?2:1,rows=Math.ceil(panels.length/columns);
    const panelWidth=multi?480:960,panelHeight=multi?320:480;
    const colorValues=colorBy?unique(points.map(p=>pointValue(p,colorBy))):[""];
    const styleValues=styleBy?unique(points.map(p=>pointValue(p,styleBy))):[""];
    const color=(p:Point)=>palette[colorValues.indexOf(colorBy?pointValue(p,colorBy):"")%palette.length]??palette[0];
    const dash=(p:Point)=>dashes[styleValues.indexOf(styleBy?pointValue(p,styleBy):"")%dashes.length]??"";
    const styleIndex=(p:Point)=>styleValues.indexOf(styleBy?pointValue(p,styleBy):"");
    const cx=coordinate(points.map(p=>p.x),logX,orderFor(x),multi?4:6);
    const yValues=points.map(p=>p.y);
    if(benchmark!==undefined&&(!logY||benchmark>0))yValues.push(benchmark);
    const cy=coordinate(yValues,logY,orderFor(y),multi?4:6);
    const series=groupSeries(points,x,y);
    const previewLimit=Math.max(150,Math.min(1200,Math.floor(16_000/Math.max(1,series.length))));
    const grid=new Map<string,Pixel[]>();
    let previewCount=0;
    const plots=panels.map((facet,i)=>{
      const ox=(i%columns)*panelWidth,oy=Math.floor(i/columns)*panelHeight;
      const left=ox+(multi?74:100),right=ox+panelWidth-22,top=oy+(multi?42:25),bottom=oy+panelHeight-58;
      const px=(p:Point)=>left+cx.position(p.x)*(right-left),py=(p:Point)=>bottom-cy.position(p.y)*(bottom-top);
      const groups=series.flatMap(group=>{
        const filtered=multi?group.filter(p=>pointValue(p,facetBy)===facet):group;
        if(!filtered.length)return [];
        const preview=previewPoints(filtered,previewLimit);
        previewCount+=preview.length;
        const pixels=preview.map(p=>({x:px(p),y:py(p),point:p}));
        for(const pixel of pixels){
          const key=cellKey(pixel.x,pixel.y),bucket=grid.get(key);
          if(bucket)bucket.push(pixel);else grid.set(key,[pixel]);
        }
        const ordered=[...pixels].sort((a,b)=>a.x-b.x);
        const distinct=new Set(filtered.map(p=>p.x)).size===filtered.length;
        const canConnect=lines&&distinct&&(cx.numeric||orderFor(x).length>0);
        const path=pixels.map(p=>`M${p.x.toFixed(2)} ${p.y.toFixed(2)}h.01`).join(" ");
        const squares=pixels.map(p=>`M${(p.x-3).toFixed(2)} ${(p.y-3).toFixed(2)}h6v6h-6z`).join(" ");
        return [{path,squares:styleBy&&styleIndex(filtered[0])%2===1?squares:"",stroke:color(filtered[0]),dash:dash(filtered[0]),line:canConnect?ordered.map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" "):""}];
      });
      return {facet,ox,oy,left,right,top,bottom,groups};
    });
    const legend=[...colorValues.filter(()=>colorBy).map((value,i)=>({label:value,stroke:palette[i%palette.length],dash:""})),...styleValues.filter(()=>styleBy).map((value,i)=>({label:value,stroke:"#222",dash:dashes[i%dashes.length]}))];
    const legendCols=legend.some(entry=>entry.label.length>30)?2:4;
    const height=rows*panelHeight+Math.ceil(legend.length/legendCols)*24+24;
    return {plots,multi,overflow,cx,cy,grid,previewCount,height,legend,legendCols,legendTop:rows*panelHeight+10,colorCount:colorValues.length,styleCount:styleValues.length};
  },[points,x,y,logX,logY,lines,colorBy,styleBy,facetBy,benchmark]);
  const activeHover=hover&&model.grid.get(cellKey(hover.x,hover.y))?.includes(hover)?hover:null;
  return <>
    {model.overflow&&<p>More than 12 panels; narrow the filters to facet the graph.</p>}
    {(model.colorCount>palette.length||model.styleCount>dashes.length)&&<p>Some colors or line styles repeat. Filter or facet to distinguish more series.</p>}
    {model.previewCount<points.length&&<p>{model.previewCount.toLocaleString()} of {points.length.toLocaleString()} points rendered as an extrema-preserving preview. Statistics and CSV use all points.</p>}
    <svg ref={svgRef} viewBox={`0 0 960 ${model.height}`} style={{width:"100%",height:"auto",background:"#fff",color:"#222"}} xmlns="http://www.w3.org/2000/svg"
      onPointerMove={event=>{
        const rect=event.currentTarget.getBoundingClientRect();
        const xx=(event.clientX-rect.left)*960/rect.width,yy=(event.clientY-rect.top)*model.height/rect.height;
        let best:Pixel|null=null,distance=100;
        const gx=Math.floor(xx/16),gy=Math.floor(yy/16);
        for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const p of model.grid.get((gx+a)+":"+(gy+b))??[]){
          const d=(p.x-xx)**2+(p.y-yy)**2;if(d<distance){best=p;distance=d;}
        }
        setHover(old=>old===best?old:best);
      }} onPointerLeave={()=>setHover(null)}>
      <rect width="960" height={model.height} fill="white"/>
      {model.plots.map((panel,i)=>{
        const {left,right,top,bottom}=panel;
        return <g key={i}>
          {model.multi&&<text x={(left+right)/2} y={panel.oy+21} textAnchor="middle" fontSize="13" fontWeight="600" fill="#222">{short(panel.facet,42)}</text>}
          {model.cx.ticks.map(t=><g key={t.v}><line x1={left+t.p*(right-left)} x2={left+t.p*(right-left)} y1={top} y2={bottom} stroke="#e5e7eb"/><text x={left+t.p*(right-left)} y={bottom+15} textAnchor="middle" fontSize={model.multi?9:11} fill="#222">{short(t.label,model.multi?12:19)}</text></g>)}
          {model.cy.ticks.map(t=><g key={t.v}><line x1={left} x2={right} y1={bottom-t.p*(bottom-top)} y2={bottom-t.p*(bottom-top)} stroke="#e5e7eb"/><text x={left-7} y={bottom-t.p*(bottom-top)+4} textAnchor="end" fontSize={model.multi?9:11} fill="#222">{short(t.label,12)}</text></g>)}
          <path d={`M${left} ${top}V${bottom}H${right}`} fill="none" stroke="#222"/>
          {benchmark!==undefined&&(!logY||benchmark>0)&&<g><line x1={left} x2={right} y1={bottom-model.cy.position(benchmark)*(bottom-top)} y2={bottom-model.cy.position(benchmark)*(bottom-top)} stroke="#777" strokeDasharray="5 4"/><text x={right-3} y={bottom-model.cy.position(benchmark)*(bottom-top)-4} fontSize="10" textAnchor="end" fill="#555">{benchmark}</text></g>}
          <text x={(left+right)/2} y={bottom+42} fontSize={model.multi?11:13} textAnchor="middle" fill="#222">{xLabel??axisName(x)}{logX&&model.cx.numeric?" (log)":""}</text>
          <text transform={`translate(${panel.ox+18} ${(top+bottom)/2}) rotate(-90)`} fontSize={model.multi?11:13} textAnchor="middle" fill="#222">{yLabel??axisName(y)}{logY&&model.cy.numeric?" (log)":""}</text>
          {panel.groups.map((group,j)=><g key={j} stroke={group.stroke} fill="none">
            {group.line&&<polyline points={group.line} strokeWidth="1.5" strokeDasharray={group.dash||undefined}/>}
            <path d={group.path} strokeWidth={model.multi?3:4} strokeLinecap="round" opacity=".8"/>
            {group.squares&&<path d={group.squares} strokeWidth="1" fill="white"/>}
          </g>)}
        </g>;
      })}
      {activeHover&&<circle data-chart-hover="" cx={activeHover.x} cy={activeHover.y} r="6" fill="none" stroke="#222"/>}
      {model.legend.map((entry,i)=><g key={i} transform={`translate(${28+(i%model.legendCols)*((960-56)/model.legendCols)} ${model.legendTop+Math.floor(i/model.legendCols)*24})`}><line x1="0" x2="22" stroke={entry.stroke} strokeWidth="2" strokeDasharray={entry.dash||undefined}/><text x="29" y="4" fontSize="11" fill="#222">{short(entry.label,model.legendCols===2?54:25)}</text></g>)}
    </svg>
    <p style={{minHeight:24,overflowWrap:"anywhere"}}>{activeHover?`${activeHover.point.sample} · ${axisName(x)}=${activeHover.point.x} · ${yLabel??axisName(y)}=${activeHover.point.y} · ${activeHover.point.dimensions.codec??""} · ${activeHover.point.dimensions.stage??""} · ${activeHover.point.run}`:"Hover over a plotted point to inspect its value and run."}</p>
  </>;
}
