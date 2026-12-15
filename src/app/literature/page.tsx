import Link from "next/link";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {MarkdownContent} from "@/components/markdown-page";

export default async function Literature({searchParams}: {
  searchParams: Promise<{paper?: string}>;
}) {
  const {paper: selected} = await searchParams;
  const markdown = await readFile(path.join(process.cwd(), "src/content/literature.md"), "utf8");

  // Each level-two heading starts a paper. Keep bibliography and notes together.
  const papers = markdown.split(/^## /m).slice(1).map(section => {
    const [title, ...lines] = section.trim().split(/\r?\n/);
    const body = lines.join("\n");
    const field = (name: string) => lines.find(line => line.startsWith("- **" + name + ":** "))
      ?.slice(("- **" + name + ":** ").length).trim();
    return {
      title,
      id: title.trim(),
      year: field("Year"),
      authors: field("Authors"),
      markdown: "# " + title + "\n" + body,
    };
  });

  const paper = papers.find(item => item.id === selected) ?? papers[0];

  return (
    <div className="study-layout literature-layout">
      <aside className="study-sidebar literature-sidebar">
        <h1>Literature</h1>
        <p>{papers.length} papers</p>
        <nav aria-label="Scientific papers">
          {papers.map(item => (
            <Link key={item.id} href={"/literature?" + new URLSearchParams({paper: item.id})}
              aria-current={item.id === paper?.id ? "page" : undefined} scroll={false}>
              {item.title}
              <small>{[item.year, item.authors].filter(Boolean).join(" · ")}</small>
            </Link>
          ))}
        </nav>
      </aside>
      <div className="study-content">
        {paper ? <MarkdownContent markdown={paper.markdown}/> : <p>No papers yet.</p>}
      </div>
    </div>
  );
}
