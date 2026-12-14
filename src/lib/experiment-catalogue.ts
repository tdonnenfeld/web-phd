/** Scientific definitions are version controlled, never inferred from imported files. */
const scientific="tdonnenfeld/tomo-compression";
const orchestration="tdonnenfeld/phd-experiments";
const refs:Record<string,string>={
 [scientific]:"909213cf0bf84b602f77c2966eec66b51061f97f",
 [orchestration]:"a7070506dc9d7a0017f8de8e5a19e8856a0a1a3e",
 "tdonnenfeld/codecomp":"1f363c30f143ead322a3fdbe3ea2d2e4c9ac4384",
 "tdonnenfeld/volcomp":"631629bef94be6ec7f1befc426758de8653e3c21",
};
export type Document={title:string;repository:string;path:string;ref:string};
function doc(title:string,repository:string,path:string):Document{
 return {title,repository,path,ref:refs[repository]};
}
const historical=doc("Original tomo2D results",scientific,"legacy/tomo2D/out/results.md");
const findings=doc("Research findings",orchestration,"docs/FINDINGS.md");
const index=doc("Scientific results index",scientific,"RESULTS_INDEX.md");
const reconstruction=doc("Reconstruction results",scientific,"results.md");
export const researchDocuments=[findings,index,doc("Methodology",orchestration,"docs/METHODOLOGY.md"),doc("Datasets",orchestration,"docs/DATASETS.md"),doc("Run registry",orchestration,"results/index.md"),doc("Roadmap",orchestration,"docs/ROADMAP.md"),historical,reconstruction];
export type ExperimentDefinition={
 id:string;title:string;question:string;reports:Document[];
 studyIds?:string[];studyKind?:string;historicalTable?:string;runIds?:string[];
};
export const experiments:ExperimentDefinition[]=[
 {id:"E01a",title:"Dataset characterization",question:"Which redundancies and intensity distributions are present in raw data?",reports:[historical],studyKind:"characterize",studyIds:["historical-tomo2d"],historicalTable:"metrics"},
 {id:"E01b",title:"Darkfield rate-distortion",question:"How compressible are dark calibration frames?",reports:[historical],studyKind:"projection-rd",studyIds:["historical-tomo2d"],historicalTable:"legacy_rd"},
 {id:"E01c",title:"Flatfield rate-distortion",question:"How compressible are flat calibration frames?",reports:[historical],studyKind:"projection-rd",studyIds:["historical-tomo2d"],historicalTable:"legacy_rd"},
 {id:"E01d",title:"Projection rate-distortion",question:"How do JPEG 2000 codecs perform on raw projections?",reports:[historical],studyKind:"projection-rd",studyIds:["historical-tomo2d"],historicalTable:"legacy_rd"},
 {id:"E01e",title:"Inter-frame prediction",question:"Does previous-frame prediction reduce entropy?",reports:[historical],studyKind:"characterize",studyIds:["historical-tomo2d"],historicalTable:"prediction"},
 {id:"E02a",title:"HEVC compression",question:"Can video coding exploit angular redundancy?",reports:[historical],studyKind:"hevc-rd",studyIds:["historical-tomo2d"],historicalTable:"rd"},
 {id:"E02b",title:"Independent / MCT / HEVC comparison",question:"How do spatial and angular coding profiles compare?",reports:[historical],studyIds:["historical-tomo2d"],historicalTable:"rd"},
 {id:"E03",title:"Grating interferometry",question:"How much phase-step information can Fourier truncation retain?",reports:[historical],studyKind:"phase-stepping",studyIds:["historical-tomo2d"],historicalTable:"gi"},
 {id:"E04",title:"Full acquisition roundtrip",question:"How does compression behave across the entire acquisition?",reports:[doc("Roundtrip protocol","tdonnenfeld/codecomp","results.md"),index]},
 {id:"E05",title:"Volume comparison",question:"How does projection compression affect reconstructed volumes?",reports:[doc("Volume comparison protocol","tdonnenfeld/volcomp","results.md"),index],studyIds:["volume-analysis-736"]},
 {id:"E06",title:"Stage error propagation",question:"How does distortion evolve across the reconstruction pipeline?",reports:[reconstruction,index],runIds:["748_2"]},
 {id:"E07",title:"Backend validation",question:"Do historical and unified implementations agree?",reports:[doc("Backend validation",orchestration,"docs/unified-backend-validation.md"),index]},
 {id:"E08",title:"Slab convergence",question:"Are small detector slabs representative of full acquisitions?",reports:[findings,doc("Large slabs",orchestration,"docs/palma-large-slabs.md")],runIds:["748_2","762","47102742918"],studyIds:["calibrated-propagation-47102742918-1"]},
 {id:"E09",title:"Center of rotation",question:"How does ALBA calibration compare with estimated centers?",reports:[findings,index],runIds:["46600600014","46648066262"]},
 {id:"E10",title:"Normalization ablation",question:"How sensitive is reconstruction to flatfield normalization?",reports:[findings,index],runIds:["46648066262"]},
 {id:"E11",title:"ENDOR reference validation",question:"Does the independent ALBA reference agree with batched reconstruction?",reports:[findings,index],runIds:["680","736"],studyIds:["volume-analysis-736"]},
 {id:"E12",title:"Padding ablation",question:"How much reconstruction distortion comes from the extrapolated detector boundary?",reports:[index],runIds:["48409525720"]},
 {id:"E13",title:"Phase retrieval",question:"How does phase retrieval affect compression error? Original evidence is not yet verified.",reports:[index]},
 {id:"E14",title:"Calibrated propagation",question:"How does error propagate using calibrated geometry and advanced normalization?",reports:[findings,reconstruction],studyIds:["calibrated-propagation-47102742918-1"],runIds:["748_2","47102742918"]},
 {id:"E15",title:"Codec baselines",question:"Compare independent, stacked and MCT compression at matched achieved rates.",reports:[index]},
];
export function matchesStudy(e:ExperimentDefinition,s:{id:string;metadata:unknown}){
 if(e.studyIds?.includes(s.id))return true;
 const m=s.metadata as {study?:string;manifest?:{parameters?:{kind?:string}}}|null;
 if(!m||!e.studyKind||e.studyKind!==m.study)return false;
 const kind=m.manifest?.parameters?.kind;
 const expected:Record<string,string>={E01b:"darks",E01c:"flats",E01d:"projections"};
 return !expected[e.id]||kind===expected[e.id];
}

/** Five scientific questions; original experiment IDs remain stable evidence anchors. */
export const studies = [
  {
    id: "S01",
    title: "Characterization of tomography data",
    period: "September–October 2026",
    question: "Which redundancies can compression exploit?",
    summary: "Historical entropy estimates show strong consecutive-frame redundancy in flats and projections, but not darkfields.",
    members: ["E01a", "E01e"],
  },
  {
    id: "S02",
    title: "Compression of raw projections",
    period: "October–November 2026",
    question: "How do existing codecs exploit spatial and angular redundancy?",
    summary: "The historical ten-frame comparison suggests a benefit from MCT at low nominal rates. Exact input and coding profiles still need replay validation.",
    members: ["E01b", "E01c", "E01d", "E02a", "E02b", "E04"],
  },
  {
    id: "S03",
    title: "Compression error propagation through reconstruction",
    period: "November–December 2026",
    question: "How does raw projection distortion affect the reconstructed volume?",
    summary: "The main thesis study: six-rate calibrated propagation, full-volume comparison, padding decomposition and codec baselines. Full sample 2 and slab results are recorded; numerical regression after refactoring remains pending.",
    members: ["E05", "E06", "E12", "E14", "E15"],
  },
  {
    id: "S04",
    title: "Validation of experimental methodology",
    period: "November–December 2026",
    question: "Can the pipeline and smaller detector slabs represent full ALBA acquisitions?",
    summary: "Independent ENDOR reference, COR and normalization sensitivity, backend agreement and slab representativity. Reference equivalence and matched-rate slab validation remain open.",
    members: ["E07", "E08", "E09", "E10", "E11"],
  },
  {
    id: "S05",
    title: "Grating interferometry compression",
    period: "October–November 2026",
    question: "Can redundancy between phase steps be exploited?",
    summary: "Fourier truncation gives preliminary scalar-count reduction, not a measured compressed-file rate. Physical-channel fidelity and the phase-retrieval protocol require further work.",
    members: ["E03", "E13"],
  },
];

export function studyExperiments(study: typeof studies[number]) {
  return experiments.filter(experiment => study.members.includes(experiment.id));
}
