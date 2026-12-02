import {parseMeasurements,type Measurement} from "./compare-metrics";
export function parseStudy(csv:string):{label:string;rows:Measurement[]}[]{
 const lines=csv.trim().replace(/^\uFEFF/,"").split(/\r?\n/);
 const header=lines.shift()??"";
 const index=header.split(",").indexOf("sample");
 if(index<0)return [{label:"CSV",rows:parseMeasurements(csv)}];
 const groups=new Map<string,string[]>();
 for(const line of lines.filter(Boolean)){
 const sample=line.split(",")[index];
 if(!sample||!/^[\w.-]{1,100}$/.test(sample))throw Error("Invalid sample identifier");
 const group=groups.get(sample)??[];group.push(line);groups.set(sample,group);
 }
 if(!groups.size||groups.size>100)throw Error("Expected 1–100 samples");
 return [...groups].map(([label,rows])=>({label,rows:parseMeasurements([header,...rows].join("\n"))}));
}
