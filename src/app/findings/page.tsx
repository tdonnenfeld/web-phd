import {researchDocuments} from "@/lib/experiment-catalogue";
import {ReportDetails} from "@/components/report-details";
export default function FindingsPage(){
 return <><h1>Research findings</h1><p>Versioned scientific reports. <a href="/experiments">Experiment catalogue</a> · <a href="/results">Stored results</a></p>{researchDocuments.map(d=><ReportDetails key={d.repository+":"+d.path} document={d}/>)}</>;
}
