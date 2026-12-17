import Link from "next/link";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {MarkdownContent} from "@/components/markdown-page";

// Journal weeks may be numbered from the start of the doctorate rather than ISO weeks.
function weekMonth(id: string, title: string) {
  const months=["January","February","March","April","May","June","July","August","September","October","November","December"];
  const named=title.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/i)?.[0];
  if(named)return id.slice(0,4)+"-"+String(months.findIndex(month=>month.toLowerCase()===named.toLowerCase())+1).padStart(2,"0");
  const [year, week] = id.split("-W").map(Number);
  const monday = new Date(Date.UTC(year, 0, 4));
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay()+6)%7 + (week-1)*7);
  return monday.toISOString().slice(0,7);
}

export default async function Journal({searchParams}: {
  searchParams: Promise<{week?: string}>;
}) {
  const {week: selected} = await searchParams;
  const markdown = await readFile(path.join(process.cwd(), "src/content/journal.md"), "utf8");
  const [intro, ...sections] = markdown.split(/^## /m);
  const weeks = sections.flatMap(section => {
    const [title, ...lines] = section.trim().split(/\r?\n/);
    const match = /^(\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3]))\b/.exec(title);
    if (!match) return [];
    return [{id: match[1], title, month: weekMonth(match[1], title),
      markdown: "# " + title + "\n\n" + lines.join("\n")}];
  }).sort((a,b) => b.id.localeCompare(a.id));
  const other = sections.filter(section => !/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])\b/.test(section.trim()));
  const months = [...new Set(weeks.map(week => week.month))];
  const week = weeks.find(item => item.id === selected) ?? weeks[0];

  return (
    <div className="study-layout">
      <aside className="study-sidebar journal-sidebar">
        <h1>Journal</h1>
        {months.map(month => (
          <section className="sidebar-group" key={month}>
            <h2>{new Date(month+"-01T00:00:00Z").toLocaleDateString("en", {
              month: "long", year: "numeric", timeZone: "UTC",
            })}</h2>
            <nav aria-label={month + " weeks"}>
              {weeks.filter(item => item.month === month).map(item => (
                <Link key={item.id} href={"/journal?week="+item.id}
                  aria-current={item.id === week?.id ? "page" : undefined} scroll={false}>
                  {item.id.slice(5).replace("W","Week ")}
                  <small>{item.title.slice(item.id.length).replace(/^\s*·\s*/, "")}</small>
                </Link>
              ))}
            </nav>
          </section>
        ))}
      </aside>
      <div className="study-content">
        {week ? <MarkdownContent markdown={week.markdown}/> : <p>No weekly entries yet.</p>}
        <details>
          <summary>About the weekly research history</summary>
          <MarkdownContent markdown={intro.replace(/^# .*\r?\n/, "") + other.map(section => "\n## "+section).join("")}/>
        </details>
      </div>
    </div>
  );
}
