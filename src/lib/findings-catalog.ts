/** Curated scientific documents, separate from operational READMEs. */
export const findingsCatalog=[
 {repo:"tdonnenfeld/tomo-compression",historical:false,documents:[
  {path:"RESULTS_INDEX.md",title:"Scientific results index"},
  {path:"results.md",title:"Compression and reconstruction results"},
  {path:"legacy/tomo2D/out/results.md",title:"Original tomo2D results"},
 ]},
 {repo:"tdonnenfeld/phd-experiments",historical:false,documents:[
  {path:"docs/FINDINGS.md",title:"Scientific findings"},
  {path:"docs/METHODOLOGY.md",title:"Methodology"},
  {path:"results/index.md",title:"Experiment results index"},
  {path:"docs/DATASETS.md",title:"Dataset inventory"},
  {path:"docs/unified-backend-validation.md",title:"Unified backend validation"},
  {path:"docs/palma-validation.md",title:"Palma validation"},
  {path:"docs/palma-large-slabs.md",title:"Large slab studies"},
  {path:"docs/projection-studies.md",title:"Projection studies"},
  {path:"docs/compare-backends.md",title:"Backend comparison"},
 ]},
 {repo:"tdonnenfeld/tomo-mct-pipeline",historical:true,documents:[{path:"results.md",title:"Original propagation results"}]},
 {repo:"tdonnenfeld/volcomp",historical:true,documents:[{path:"results.md",title:"Original volume comparison results"}]},
 {repo:"tdonnenfeld/codecomp",historical:true,documents:[{path:"results.md",title:"Original compression results"}]},
] as const;
