type Preset={id:string;label:string;x:string;y:string;filters:Record<string,string>;logX:boolean;logY:boolean;lines:boolean;color:string;style:string;facet:string};
export const explorerPresets:Preset[]=[
  {id:"entropy",label:"S01 · Inter-projection redundancy",x:"sample",y:"entropy:characterization",filters:{},logX:false,logY:false,lines:false,color:"sample",style:"representation",facet:""},
  {id:"rd",label:"S02 · Projection rate-distortion",x:"bps",y:"psnr_db:projection_rd",filters:{stage:"projection",image_kind:"tomography"},logX:true,logY:false,lines:true,color:"sample",style:"codec",facet:""},
  {id:"codec",label:"S02 · Codec comparison by sample",x:"bps",y:"psnr_db:projection_rd",filters:{stage:"projection",image_kind:"tomography"},logX:true,logY:false,lines:true,color:"codec",style:"codec",facet:"sample"},
  {id:"recon",label:"S03 · Reconstruction rate-distortion",x:"bps",y:"range_normalized_mse:full_compression",filters:{stage:"reconstruction",variant:"full"},logX:true,logY:true,lines:true,color:"sample",style:"codec_profile",facet:""},
  {id:"propagation",label:"S03 · Error through the pipeline",x:"stage",y:"range_normalized_mse:full_compression",filters:{variant:"full",requested_ratio:"16"},logX:false,logY:true,lines:true,color:"sample",style:"codec_profile",facet:""},
  {id:"transition",label:"S03 · Stage-to-stage propagation",x:"output_stage",y:"nmse_ratio:full_compression",filters:{variant:"full",requested_ratio:"16"},logX:false,logY:true,lines:true,color:"sample",style:"codec_profile",facet:""},
  {id:"slices",label:"S03 · Slice-wise reconstruction error",x:"slice",y:"slice_mse:full_compression",filters:{variant:"full",requested_ratio:"16"},logX:false,logY:true,lines:true,color:"sample",style:"codec_profile",facet:"sample"},
  {id:"slabs",label:"S04.1 · Spatial representativeness (raw MSE)",x:"rows",y:"mse:spatial_representativeness",filters:{requested_ratio:"16"},logX:true,logY:true,lines:true,color:"sample",style:"",facet:""},
  {id:"convergence",label:"S04 · Slab convergence",x:"variant",y:"mse:slab_convergence",filters:{stage:"reconstruction",reference:"slab_32rows"},logX:false,logY:false,lines:false,color:"sample",style:"",facet:""},
];
