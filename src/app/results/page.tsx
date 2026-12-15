import {db} from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Results({searchParams}: {
  searchParams: Promise<{study?: string; table?: string}>;
}) {
  const {study: id, table: name} = await searchParams;
  try {
    if (!process.env.DATABASE_URL) throw Error("Database not configured");
    const {rows: studies} = await db.query<{id: string; importedAt: Date}>(
      'SELECT id, "importedAt" FROM public."ResearchStudy" ORDER BY "importedAt" DESC'
    );
    const study = typeof id === "string" && studies.some(s => s.id === id)
      ? (await db.query('SELECT * FROM public."ResearchStudy" WHERE id = $1', [id])).rows[0] : null;
    const tables = study?.tables as Record<string, unknown> | null;
    const names = tables ? Object.keys(tables).filter(key => Array.isArray(tables[key])) : [];
    const selected = typeof name === "string" && names.includes(name) ? name : names[0];
    const rows = selected && tables ? tables[selected] as Record<string, unknown>[] : [];
    const preview = rows.slice(0,100).filter(row => row && typeof row === "object" && !Array.isArray(row));
    const columns = [...new Set(preview.flatMap(row => Object.keys(row)))];

    return (
      <>
        <h1>Stored numerical results</h1>
        <p>Read-only database. Add results manually with the results command. Curated findings belong in the study Markdown.</p>
        <p><a href="/experiments">Experiments</a></p>
        <ul>{studies.map(item => (
          <li key={item.id}>
            <a href={"/results?study="+encodeURIComponent(item.id)}>{item.id}</a>
            {" · "+item.importedAt.toISOString().slice(0,10)}
          </li>
        ))}</ul>
        {!studies.length && <p>No stored studies.</p>}
        {study && <>
          <h2>{study.id}</h2>
          <nav aria-label="Stored tables">{names.map(key => (
            <a key={key} href={"/results?"+new URLSearchParams({study: study.id, table: key})}
              aria-current={key===selected ? "page" : undefined}>{key}</a>
          ))}</nav>
          <p>{rows.length} rows; first {preview.length} shown.</p>
          <div className="table-scroll">
            <table><thead><tr>{columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
              <tbody>{preview.map((row,i) => <tr key={i}>{columns.map(column =>
                <td key={column}>{row[column] == null ? "—" : String(row[column])}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <details><summary>Provenance</summary><pre>{JSON.stringify(study.metadata,null,2)}</pre></details>
        </>}
      </>
    );
  } catch {
    return <><h1>Stored numerical results</h1><p>Database unavailable. Check DATABASE_URL.</p></>;
  }
}
