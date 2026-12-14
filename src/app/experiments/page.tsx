import {db} from "@/lib/db";
import {studies, studyExperiments, matchesStudy} from "@/lib/experiment-catalogue";
import {ReportDetails} from "@/components/report-details";

export const dynamic = "force-dynamic";

export default async function ExperimentsPage() {
  const stored = await db.researchStudy.findMany({
    select: {id: true, metadata: true},
    orderBy: {importedAt: "desc"},
  });

  return (
    <>
      <h1>Research studies</h1>
      <p>Four scientific questions from the first three months of the PhD. Original experiment IDs and evidence are retained below each study.</p>
      {studies.map(study => {
        const members = studyExperiments(study);
        return (
          <section className="panel spaced" id={study.id} key={study.id}>
            <p className="muted small">{study.id} · {study.period}</p>
            <h2>{study.title}</h2>
            <p><strong>{study.question}</strong></p>
            <p>{study.summary}</p>
            <details>
              <summary>Experiments and evidence ({members.length})</summary>
              {members.map(experiment => {
                const results = stored.filter(result => matchesStudy(experiment, result));
                return (
                  <section className="entry" key={experiment.id} id={experiment.id}>
                    <h3>{experiment.id} · {experiment.title}</h3>
                    <p>{experiment.question}</p>
                    {results.length > 0 && (
                      <ul>{results.map(result => (
                        <li key={result.id}>
                          <a href={"/results?study=" + encodeURIComponent(result.id) +
                            (result.id === "historical-tomo2d" && experiment.historicalTable
                              ? "&table=" + encodeURIComponent(experiment.historicalTable) : "")}>
                            {result.id}
                          </a>
                        </li>
                      ))}</ul>
                    )}
                    {experiment.runIds?.length ? <p>Recorded runs: {experiment.runIds.join(", ")}</p> : null}
                    {experiment.reports.map(report => (
                      <ReportDetails key={report.repository + ":" + report.path} document={report}/>
                    ))}
                  </section>
                );
              })}
            </details>
          </section>
        );
      })}
      <p><a href="/results">Browse or import stored numerical results</a></p>
    </>
  );
}
