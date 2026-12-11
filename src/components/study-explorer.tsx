"use client";

import {useEffect, useState} from "react";
import {ScientificPlot} from "@/components/scientific-plot";
import {StudyImages} from "@/components/study-images";
import {RDCurves} from "@/components/rd-curves";
import type {Measurement} from "@/lib/compare-metrics";

type Row = Record<string, string | number | null>;
type Study = {
  id: string;
  metadata: unknown;
  tables: Record<string, Row[]>;
};

export function StudyExplorer({
  initialStudy = "",
  initialTable = "",
}: {
  initialStudy?: string;
  initialTable?: string;
}) {
  const [list, setList] = useState<{id: string}[]>([]);
  const [id, setId] = useState(initialStudy);
  const [study, setStudy] = useState<Study | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadList() {
    const response = await fetch("/api/studies", {cache: "no-store"});
    if (!response.ok) throw Error("Study list unavailable");
    setList(await response.json());
  }

  async function importResults() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/studies", {method: "POST"});
      if (!response.ok) throw Error("Result import failed");
      const data = await response.json();
      setError((data.errors ?? []).join("; "));
      await loadList();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void loadList().catch(e => setError(String(e)));
  }, []);

  useEffect(() => {
    setStudy(null);
    if (!id) return;
    const controller = new AbortController();
    fetch("/api/studies/" + encodeURIComponent(id), {signal: controller.signal})
      .then(async response => {
        if (!response.ok) throw Error("Study unavailable");
        return response.json();
      })
      .then(data => {
        if (!controller.signal.aborted) setStudy(data);
      })
      .catch(e => {
        if (!controller.signal.aborted) setError(String(e));
      });
    return () => controller.abort();
  }, [id]);

  return (
    <section className="panel spaced">
      <h2>Stored studies</h2>
      <div className="toolbar">
        <label className="field">
          Study
          <select value={id} onChange={e => setId(e.target.value)}>
            <option value="">Select study</option>
            {list.map(s => <option key={s.id}>{s.id}</option>)}
          </select>
        </label>
        <button className="button" disabled={busy} onClick={() => void importResults()}>
          {busy ? "Importing…" : "Import local results"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {study && <StudyDetails key={study.id} study={study} initialTable={initialTable}/>}
    </section>
  );
}

function StudyDetails({study, initialTable}: {study: Study; initialTable: string}) {
  const tables = study.tables;
  const defaultTable = tables.rd ? "rd" : tables.metrics ? "metrics" : Object.keys(tables)[0] ?? "";
  const [table, setTable] = useState(Object.hasOwn(tables, initialTable) ? initialTable : defaultTable);
  const metadata = study.metadata as {images?: Record<string, unknown>} | null;
  const paths = Object.keys(metadata?.images ?? {});
  const figures = paths.filter(path => !path.startsWith("examples/"));
  const [figure, setFigure] = useState(figures[0] ?? "");
  const rows = tables[table] ?? [];
  const columns = Object.keys(rows[0] ?? {});
  const series = reconstructionSeries(study);

  function downloadCsv() {
    const quote = (value: unknown) => '"' + String(value ?? "").replaceAll('"', '""') + '"';
    const csv = [
      columns.map(quote).join(","),
      ...rows.map(row => columns.map(column => quote(row[column])).join(",")),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], {type: "text/csv"}));
    const a = document.createElement("a");
    a.href = url;
    a.download = study.id + "-" + table + ".csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="spaced">
      {series.length > 0 && <RDCurves series={series}/>}
      <ScientificPlot tables={tables} initialTable={table}/>
      {paths.some(path => path.startsWith("examples/")) &&
        <StudyImages id={study.id} metadata={study.metadata}/>}
      {figures.length > 0 && (
        <>
          <label className="field">
            Original figure
            <select value={figure} onChange={e => setFigure(e.target.value)}>
              {figures.map(path => <option key={path}>{path}</option>)}
            </select>
          </label>
          <img
            alt={figure}
            style={{maxWidth: "100%"}}
            src={"/api/studies/" + encodeURIComponent(study.id) + "/image?" + new URLSearchParams({path: figure})}
          />
        </>
      )}
      <div className="toolbar">
        <label className="field">
          Stored table
          <select value={table} onChange={e => setTable(e.target.value)}>
            {Object.keys(tables).map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <button className="button" disabled={!rows.length} onClick={downloadCsv}>Export CSV</button>
      </div>
      <p>{rows.length} rows; first {Math.min(rows.length, 100)} shown.</p>
      <div className="comparison-scroll">
        <table className="comparison-table">
          <thead><tr>{columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
          <tbody>
            {rows.slice(0, 100).map((row, i) => (
              <tr key={i}>
                {columns.map(column => <td key={column}>{row[column] === null ? "—" : String(row[column])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>Provenance</summary>
        <pre style={{whiteSpace: "pre-wrap"}}>{JSON.stringify(study.metadata, null, 2)}</pre>
      </details>
    </div>
  );
}

function reconstructionSeries(study: Study) {
  const groups = new Map<string, Measurement[]>();
  for (const row of study.tables.metrics ?? []) {
    if (typeof row.stage !== "string" ||
        typeof row.bps !== "number" ||
        typeof row.mse !== "number") continue;
    const sample = String(row.sample ?? "Study");
    const values = groups.get(sample) ?? [];
    values.push({
      stage: row.stage,
      ratio: typeof row.requested_ratio === "number" ? row.requested_ratio : null,
      bps: row.bps,
      mse: row.mse,
      normalized_mse: typeof row.normalized_mse === "number" ? row.normalized_mse : null,
    });
    groups.set(sample, values);
  }
  return Array.from(groups, ([label, rows]) => ({label, rows}));
}
