import Link from "next/link";
import ExperimentNotebook from "@/components/experiment-notebook";

export const dynamic = "force-dynamic";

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
      </aside>
      <div className="study-content experiment-notebook">
        <ExperimentNotebook study={study.id}/>
      </div>
    </div>
  );
}
