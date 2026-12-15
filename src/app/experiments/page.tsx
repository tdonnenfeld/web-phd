import Link from "next/link";
import {MarkdownPage} from "@/components/markdown-page";
import {getStudyFigure} from "@/lib/study-figures";
import {visualizationOptions} from "@/lib/visualizations";
import Visualization from "../results/visualization";

export const dynamic = "force-dynamic";

async function StudyPlot({study}:{study:string}) {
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

const studies = [
  {
    "id": "S01",
    "title": "Data characterization"
  },
  {
    "id": "S02",
    "title": "Raw projection compression"
  },
  {
    "id": "S03",
    "title": "Error propagation"
  },
  {
    "id": "S04",
    "title": "Methodology validation"
  }
];

export default async function ExperimentsPage({searchParams}: {
  searchParams: Promise<{study?: string}>;
}) {
  const {study: selected} = await searchParams;
  const study = studies.find(item => item.id === selected) ?? studies[0];

  return (
    <div className="study-layout">
      <aside className="study-sidebar">
        <h1>Experiments</h1>
        <nav aria-label="Scientific studies">
          {studies.map(item => (
            <Link key={item.id} href={"/experiments?study=" + item.id}
              aria-current={item.id === study.id ? "page" : undefined}>
              <small>{item.id}</small>{item.title}
            </Link>
          ))}
        </nav>
        <p><Link href="/results">Stored numerical results</Link></p>
      </aside>
      <div className="study-content">
        {study.id==="S04"&&<StudyPlot study="S04.1"/>}
        <StudyPlot study={study.id}/>
        <MarkdownPage file={"experiments/" + study.id + ".md"}/>
      </div>
    </div>
  );
}
