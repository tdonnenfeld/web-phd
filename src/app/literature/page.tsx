import Link from "next/link";
import Form from "next/form";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {MarkdownContent} from "@/components/markdown-page";
import {paperPdfUrl} from "@/lib/assets";

export default async function Literature({searchParams}: {
  searchParams: Promise<{paper?: string; pdf?: string}>;
}) {
  const {paper: selected, pdf: pdfMode} = await searchParams;
  const markdown = await readFile(path.join(process.cwd(), "src/content/literature.md"), "utf8");

  // Each level-two heading starts a paper. Keep bibliography and notes together.
  const papers = markdown.split(/^## /m).slice(1).map(section => {
    const [title, ...lines] = section.trim().split(/\r?\n/);
    const body = lines.filter(line => !line.startsWith("- **PDF:** ")).join("\n");
    const field = (name: string) => lines.find(line => line.startsWith("- **" + name + ":** "))
      ?.slice(("- **" + name + ":** ").length).trim();
    return {
      title,
      id: title.trim(),
      year: field("Year"),
      authors: field("Authors"),
      read: field("Status")?.toLowerCase() === "read",
      pdf: field("PDF"),
      markdown: "# " + title + "\n" + body,
    };
  });

  const groups = [
    {title: "Read", papers: papers.filter(item => item.read)},
    {title: "Not read", papers: papers.filter(item => !item.read)},
  ];
  const paper = papers.find(item => item.id === selected) ?? groups[0].papers[0] ?? groups[1].papers[0];
  const pdfUrl = await paperPdfUrl(paper?.pdf);
  const showingPdf = pdfMode === "1" && !!pdfUrl && paper?.id === selected;

  return (
    <div className={"study-layout literature-layout"+(showingPdf?" literature-reading":"")}>
      {showingPdf ? (
        <aside className="literature-pdf-pane" aria-label="Paper PDF">
          <iframe className="literature-pdf-viewer" title={paper.title+" PDF"} src={pdfUrl!+"#view=FitH"}/>
        </aside>
      ) : (
        <aside className="study-sidebar literature-sidebar">
          <h1>Literature</h1>
          <p>{papers.length} papers</p>
          {groups.map(group => (
            <section className="sidebar-group" key={group.title}>
              <h2>{group.title} ({group.papers.length})</h2>
              <nav aria-label={group.title + " papers"}>
                {group.papers.map(item => (
                  <Link key={item.id} href={"/literature?" + new URLSearchParams({paper: item.id})}
                    aria-current={item.id === paper?.id ? "page" : undefined} scroll={false}>
                    {item.title}
                    <small>{[item.year, item.authors].filter(Boolean).join(" · ")}</small>
                  </Link>
                ))}
              </nav>
              {!group.papers.length && <p>No papers.</p>}
            </section>
          ))}
        </aside>
      )}
      <div className="study-content literature-details">
        {paper && pdfUrl && (
          <div className="literature-pdf-controls">
            <Form action="/literature" scroll={false}>
              <input type="hidden" name="paper" value={paper.id}/>
              {!showingPdf && <input type="hidden" name="pdf" value="1"/>}
              <button type="submit" className="literature-pdf-toggle" role="switch" aria-checked={showingPdf}>
                <span className="literature-switch-track" aria-hidden="true"/>
                Show PDF
              </button>
            </Form>
            {showingPdf && <a href={pdfUrl} target="_blank" rel="noopener noreferrer">Open in new tab</a>}
          </div>
        )}
        {paper?.pdf && !pdfUrl && <p className="literature-pdf-missing">PDF not available on the server.</p>}
        {paper ? <MarkdownContent markdown={paper.markdown}/> : <p>No papers yet.</p>}
      </div>
    </div>
  );
}
