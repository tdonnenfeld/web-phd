import pg from "pg";
import {mkdir, writeFile} from "node:fs/promises";
import path from "node:path";

const target = process.argv[2];
if (!target) throw Error("Usage: export-notes.mjs NEW_OUTPUT_DIRECTORY");
if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL");
const db = new pg.Pool({connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000});
const text = value => String(value ?? "").replace(/[\r\n]+/g," ").replace(/[\\*`_\[\]#<>|]/g,"\\$&");

function notes(entries, heading) {
  return "# "+heading+"\n\n"+entries.map(entry =>
    "## "+entry.date.toISOString().slice(0,10)+" — "+text(entry.title)+"\n\n"+
    (entry.period === "DAY" ? "" : "Period: "+entry.period+"\n\n")+
    entry.content+"\n\n"+
    entry.links.map(link => "- "+text(link.label)+": "+link.url).join("\n")
  ).join("\n\n");
}

try {
  const {rows: journal} = await db.query('SELECT * FROM public."JournalEntry" ORDER BY date DESC, "createdAt" DESC');
  const {rows: links} = await db.query('SELECT * FROM public."ResourceLink"');
  const {rows: literature} = await db.query('SELECT * FROM public."LiteraturePaper" ORDER BY "createdAt" ASC');
  for (const entry of journal) entry.links = links.filter(link => link.journalId === entry.id);
  // New directory only: do not overwrite manually edited Markdown.
  await mkdir(target, {mode:0o700});
  const save = (name, body) => writeFile(path.join(target,name),body,{flag:"wx",mode:0o600});
  await save("original-records.json", JSON.stringify({journal,literature},null,2)+"\n");
  await save("journal.md", notes(journal.filter(e=>e.period==="DAY"),"Journal")+"\n");
  await save("journal-archive.md", notes(journal.filter(e=>e.period!=="DAY"),"Archived weekly and monthly notes")+"\n");
  await save("literature.md","# Literature\n\n"+literature.map(paper =>
    "## "+text(paper.paper)+"\n\n"+
    "- Authors: "+text(paper.authors)+"\n"+
    "- Year: "+text(paper.year)+"\n"+
    "- Journal: "+text(paper.journal)+"\n"+
    "- Image type: "+text(paper.imageType)+"\n\n"+paper.notes
  ).join("\n\n")+"\n");
  console.log("Exported "+journal.length+" journal entries and "+literature.length+" papers to "+target);
  console.log("Review the private export before copying Markdown into src/content. Database records are unchanged.");
} finally {
  await db.end();
}
