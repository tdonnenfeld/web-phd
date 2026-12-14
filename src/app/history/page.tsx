import {readFile} from "node:fs/promises";
import path from "node:path";
import ReactMarkdown from "react-markdown";

export default async function HistoryPage() {
  const history = await readFile(path.join(process.cwd(), "research", "history.md"), "utf8");
  return <article className="markdown">
    <p><a href="/">Back to journal</a></p>
    <ReactMarkdown>{history}</ReactMarkdown>
  </article>;
}
