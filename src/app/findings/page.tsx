const base = "https://github.com/tdonnenfeld/phd-experiments/blob/main/";
const documents = [
  ["docs/FINDINGS.md", "Major scientific findings"],
  ["docs/METHODOLOGY.md", "Methodology and reproducibility"],
  ["docs/DATASETS.md", "Datasets and calibration"],
  ["results/index.md", "Major experimental runs"],
  ["docs/ROADMAP.md", "Research roadmap"],
];
export default function Findings() {
  return <>
    <h1>Research findings</h1>
    <p>The version-controlled research catalogue lives in phd-experiments.</p>
    <ul>{documents.map(([path,label]) => <li key={path}><a href={base+path}>{label}</a></li>)}</ul>
    <p><a href="/results">Explore numerical results and figures</a>.</p>
  </>;
}
