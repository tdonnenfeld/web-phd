import {getStudyFigure} from "@/lib/study-figures";
import {visualizationOptions} from "@/lib/visualizations";
import Visualization from "@/components/visualization";

export default async function Plot({id:study}:{id:string}) {
  const figure=getStudyFigure(study);
  if(!figure)return null;
  try {
    const options=await visualizationOptions(figure);
    return <Visualization key={study} options={options} study={study}/>;
  } catch(e) {
    console.error("Study figure unavailable",e);
    return <section><h2>{figure.title}</h2><p>Scientific database unavailable.</p></section>;
  }
}

