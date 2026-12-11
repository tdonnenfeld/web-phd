import {StudyExplorer} from "@/components/study-explorer";

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{study?: string; table?: string}>;
}) {
  const {study, table} = await searchParams;
  return (
    <>
      <h1>Results</h1>
      <p>Scientific measurements, original figures and provenance stored in the database.</p>
      <p><a href="/experiments">Experiment definitions</a> · <a href="/findings">Scientific findings</a> · <a href="/results/archive">Archived runs</a></p>
      <StudyExplorer initialStudy={typeof study === "string" ? study : ""} initialTable={typeof table === "string" ? table : ""}/>
    </>
  );
}
