import {visualizationOptions} from "@/lib/visualizations";
import Visualization from "../results/visualization";

export const dynamic = "force-dynamic";

export default async function DataPage() {
  try {
    const options=await visualizationOptions();
    return <><h1>Data</h1><Visualization options={options}/></>;
  } catch(e) {
    console.error("Data visualizer unavailable",e);
    return <><h1>Data</h1><p>Scientific database unavailable.</p></>;
  }
}
