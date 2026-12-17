export const studyFigures = {
  S01: {
    title: "Entropy before and after inter-frame prediction",
    x: "dimension:stage", y: "metric:entropy",
    protocol: "characterization", dimensions: {},
    logX: false, logY: false, lines: false,
    distinguish: "representation",
    description: "Compare original and prediction residual entropy across image types and samples",
  },
  S02: {
    title: "Projection rate–distortion",
    x: "dimension:bps", y: "metric:psnr_db",
    protocol: "projection_rd", dimensions: {stage:"projection", image_kind:"tomography"},
    logX: true, logY: false, lines: true,
    distinguish: "codec",
    description: "Global PSNR against achieved bitrate for Kakadu and kakadu MCT on the same projection selection",
  },
  S03: {
    title: "Distortion through the reconstruction pipeline",
    x: "dimension:stage", y: "metric:range_normalized_mse",
    protocol: "full_compression", dimensions: {variant:"full"},
    logX: false, logY: true, lines: true,
    distinguish: "",
    ratio: "16",
    order: ["projection","normalization","absorbance","padding","reconstruction"],
    description: "Per stage normalized MSE progression",
  },
  "S04.1": {
    title: "Spatial representativeness of central slabs",
    x: "dimension:rows", y: "metric:mse",
    protocol: "spatial_representativeness", dimensions: {stage:"reconstruction", reference:"uncompressed_full"},
    logX: false, logY: false, lines: true,
    distinguish: "", ratio: "", yLabel:"Mean absolute relative MSE error (%)",
    description: "Central slab MSE versus full-volume MSE after full-acquisition compression, averaged across selected nominal ratios within each source run.",
  },
  "S04.2": {
    title: "Relative MSE difference across compression ratios",
    x: "dimension:requested_ratio", y: "metric:mse",
    protocol: "spatial_representativeness", dimensions: {stage:"reconstruction", reference:"uncompressed_full", variant:"quick_4rows"},
    logX: true, logY: false, lines: true,
    distinguish: "", yLabel:"Signed relative MSE difference (%)", benchmark:0,
    description: "Four central slices versus the full volume after full-acquisition compression. Positive values overestimate full-volume MSE; negative values underestimate it.",
  },
  S04: {
    title: "Reconstruction convergence with detector slab height",
    x: "dimension:variant", y: "metric:mse",
    protocol: "slab_convergence", dimensions: {stage:"reconstruction", reference:"slab_32rows"},
    logX: false, logY: false, lines: false,
    distinguish: "",
    order: ["quick_4rows","slab_16rows","slab_32rows"],
    description: "Uncompressed reconstruction MSE on the same physical detector row against the 32-row reference. This does not establish equivalence to a full acquisition.",
  },
} satisfies Record<string, {
  title:string; x:string; y:string; protocol:string; dimensions:Record<string,string>;
  logX:boolean; logY:boolean; lines:boolean; distinguish:string; ratio?:string;
  order?:string[]; description:string; yLabel?:string; benchmark?:number;
}>;

export type StudyId = keyof typeof studyFigures;
export type StudyFigure = {
  title:string; x:string; y:string; protocol:string; dimensions:Record<string,string>;
  logX:boolean; logY:boolean; lines:boolean; distinguish:string; ratio?:string;
  order?:string[]; description:string; yLabel?:string; benchmark?:number;
};
export function getStudyFigure(id:string): StudyFigure | undefined {
  return Object.hasOwn(studyFigures,id) ? studyFigures[id as StudyId] : undefined;
}
