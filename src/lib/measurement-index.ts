import {parseStudy} from "@/lib/study-metrics";
export function measurementRows(files:Map<string,Buffer>){
 const path=["metrics.csv","summary.csv"].find(p=>files.has(p));
 if(!path)return [];
 const csv=files.get(path)!;
 if(csv.length>5*1024*1024)return [];
 try{return parseStudy(csv.toString("utf8")).flatMap(s=>s.rows.map((r,ordinal)=>({...r,sourcePath:path,sample:s.label,ordinal})));}catch{return [];}
}
