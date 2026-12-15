import Link from "next/link";
import {db} from "@/lib/db";
import {studies, studyExperiments, matchesStudy} from "@/lib/experiment-catalogue";
import {runbooks} from "@/lib/experiment-runbooks";
import {ReportDetails} from "@/components/report-details";

export const dynamic = "force-dynamic";

export default async function ExperimentsPage({
  searchParams,
}: {
  searchParams: Promise<{study?: string}>;
}) {
  const {study: selected} = await searchParams;
  const study = studies.find(item => item.id === selected) ?? studies[0];
  const members = studyExperiments(study);
  const stored = await db.researchStudy.findMany({
    select: {id: true, metadata: true},
    orderBy: {importedAt: "desc"},
  });

  return (
    <div className="study-layout">
      <aside className="study-sidebar">
        <h1>Experiments</h1>
        <nav aria-label="Scientific studies">
          {studies.map(item => (
            <Link
              key={item.id}
              href={"/experiments?study=" + item.id}
              aria-current={item.id === study.id ? "page" : undefined}
            >
              <small>{item.id}</small>
              {item.title}
            </Link>
          ))}
        </nav>
        <p><Link href="/results">Stored results</Link></p>
      </aside>

      <article className="study-content" id={study.id}>
        <p className="muted small">{study.period}</p>
        <h2>{study.title}</h2>
        <h3>Research question</h3>
        <p>{study.question}</p>
        <h3>Findings and progress</h3>
        <p>{study.summary}</p>

        <h3>How to run</h3>
        <p>Run commands on the indicated machine, not on the web server. Use fresh output directories, record Git commits and input checksums, and verify dataset and codec availability before running. A completed command is not proof of numerical reproduction.</p>
        <p><a href="https://github.com/tdonnenfeld/tomo-compression/blob/main/RESULTS_INDEX.md">Scientific reproducibility index</a> · <a href="https://github.com/tdonnenfeld/phd-experiments/blob/main/README.md">Execution setup</a></p>
        <h3>Experiments and evidence</h3>
        {members.map(experiment => {
          const results = stored.filter(result => matchesStudy(experiment, result));
          const recipe = runbooks[experiment.id];
          return (
            <details className="entry" key={experiment.id} id={experiment.id}>
              <summary>{experiment.title}</summary>
              <p>{experiment.question}</p>
              {recipe && <div>
                <h4>How to run · {recipe.environment}</h4>
                <p>{recipe.prerequisites}</p>
                <pre><code>{recipe.command}</code></pre>
                <p><strong>Outputs:</strong> {recipe.outputs}</p>
                <p className="muted">{recipe.caveat}</p>
              </div>}
              {results.length > 0 && (
                <ul>{results.map(result => (
                  <li key={result.id}>
                    <Link href={"/results?study=" + encodeURIComponent(result.id) +
                      (result.id === "historical-tomo2d" && experiment.historicalTable
                        ? "&table=" + encodeURIComponent(experiment.historicalTable) : "")}>
                      {result.id}
                    </Link>
                  </li>
                ))}</ul>
              )}
              {experiment.runIds?.length ? <p>Recorded runs: {experiment.runIds.join(", ")}</p> : null}
              {experiment.reports.map(report => (
                <ReportDetails key={report.repository + ":" + report.path} document={report}/>
              ))}
            </details>
          );
        })}
      </article>
    </div>
  );
}
