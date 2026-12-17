import {readFile} from "node:fs/promises";
import path from "node:path";
import ReactMarkdown, {defaultUrlTransform} from "react-markdown";
import remarkGfm from "remark-gfm";

// Only call with fixed filenames selected by the application.
export async function MarkdownPage({file}: {file: string}) {
  const markdown = await readFile(path.join(process.cwd(), "src/content", file), "utf8");
  return <MarkdownContent markdown={markdown}/>;
}

export function MarkdownContent({markdown}: {markdown: string}) {
  return <article className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} urlTransform={url=>defaultUrlTransform(url.replace(/^(?:\.\.?\/)?assets\//,"/assets/"))}>{markdown}</ReactMarkdown></article>;
}
