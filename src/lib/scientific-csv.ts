/** Parse scientific CSV, including quoted JSON configs and escaped quotes. */
export type ScientificRow=Record<string,string|number|null>;
export function parseScientificCsv(text:string):ScientificRow[]{
  const records:string[][]=[];
  let row:string[]=[],cell="",quoted=false,closed=false;
  const field=()=>{row.push(cell);cell="";closed=false;};
  const line=()=>{field();records.push(row);row=[];if(records.length>200001)throw Error("Too many CSV rows");};
  const source=text.replace(/^\uFEFF/,"");
  for(let i=0;i<source.length;i++){
    const ch=source[i];
    if(quoted){
      if(ch==='"'&&source[i+1]==='"'){cell+='"';i++;}
      else if(ch==='"'){quoted=false;closed=true;}
      else cell+=ch;
    }else if(ch===","){field();}
    else if(ch==="\n"||ch==="\r"){
      if(ch==="\r"&&source[i+1]==="\n")i++;
      line();
    }else if(ch==='"'&&!cell&&!closed){quoted=true;}
    else if(ch==='"'||closed){throw Error("Invalid CSV quoting");}
    else cell+=ch;
  }
  if(quoted)throw Error("Unterminated quoted CSV field");
  if(row.length||cell||closed)line();
  const keys=records.shift();
  if(!keys?.length||keys.length>128||new Set(keys).size!==keys.length||keys.some(k=>!/^\w+$/.test(k)))throw Error("Invalid CSV headers");
  return records.filter(r=>r.length!==1||r[0]!=="").map(r=>{
    if(r.length!==keys.length)throw Error("Invalid CSV row");
    return Object.fromEntries(keys.map((k,i)=>{
      const v=r[i];
      // Preserve exact text for nonnumeric fields and explicit infinities/NaNs.
      const number=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(Number(v));
      return [k,v===""?null:number?Number(v):v];
    }));
  });
}
