import {realpath,stat} from "node:fs/promises";
import path from "node:path";

export const MAX_ASSET_BYTES = 32 * 1024 * 1024;

const assetDirectory = path.join(process.cwd(),"src","content","assets");

export function isPaperPdf(name: string) {
  return /^[a-zA-Z0-9][a-zA-Z0-9_.-]*\.pdf$/i.test(name);
}

async function locate(directory: string, file: string[]) {
  try {
    const root = await realpath(directory);
    const target = await realpath(path.join(root,...file));
    const relative = path.relative(root,target);
    if (!relative || relative === ".." || relative.startsWith(".."+path.sep) || path.isAbsolute(relative)) return null;
    const info = await stat(target);
    return info.isFile() ? {target, size:info.size} : null;
  } catch {
    return null;
  }
}

// Private PDFs share the authenticated /assets/papers/ namespace. Never
// expose other files or directories from the private mount.
export async function resolveAsset(file: string[]) {
  if (!file?.length || file.some(part => !part || part.startsWith(".") || /[\\/\0]/.test(part))) return null;
  if (file.length === 2 && file[0] === "papers" && isPaperPdf(file[1])) {
    const directory = process.env.PAPERS_DIRECTORY || path.join(process.cwd(),"data","papers");
    const privatePdf = await locate(directory,[file[1]]);
    if (privatePdf) return privatePdf;
  }
  return locate(assetDirectory,file);
}

export async function paperPdfUrl(filename?: string) {
  if (!filename || !isPaperPdf(filename)) return null;
  const file = await resolveAsset(["papers", filename]);
  return file && file.size <= MAX_ASSET_BYTES ? "/assets/papers/" + encodeURIComponent(filename) : null;
}
