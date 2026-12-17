# Weekly research history

## 2026-W01 · 15–20 September

- Started on 15 September 2026.
- Wrote quick email to Joan Bartrina to see how we manage during Sebastia's leave.
- Going for one weekly meeting on tuesdays.
- No completed compression experiment established for this week.

## 2026-W02 · 21–27 September

- Had access to ALBA FaXToR TOMO samples 0001–0006 : classic computed tomography samples.
- PCO_EDGE is the main camera that yields 2048x2048 16 bits images.
- Identified PCO_EDGE projections, flatfields and darkfields.
- Two axis of research / test : RD on raw projections and RD on reconstructed volumes.
- Raw projections : quite straight forward, compress projcetions and assess.
- Recon. Volumes: compress raw projections, reconstruct both reference and decoded data, compare reconstruction errors ( see schema )

![Projection](assets/PCO_EDGE_tomography_data_0000.png)
![Normalized Projection](assets/PCO_EDGE_tomography_data_0000_normalized.png)

## 2026-W03 · 28 September–4 October

- Successful first Kakadu roundtrip on SAMPLE_0001, 2048 × 2048 uint16
- Getting familiar with globus ( see obsidian )
- Documented typical acquisition of 200 darks, 200 flats and 2,000 projections
- Exploratory frame analysis and Grok integration : comparison between JPEG2000 BloscGrok implem and Kakadu implementation
  resolved native library compatibility issue and verified lossless synthetic roundtrip. Evidence: dated research discussions.

![Projection Histogram and per slice entropy](assets/dataset_overview.png)

## 2026-W04 · 5–11 October

- Starting to work with gici-gpu machine
- persistent results and dataset indexing in a first tomo2D project (<https://github.com/tdonnenfeld/tomo2D>)
  [Simple entropy computation to start tomo2D](https://github.com/tdonnenfeld/tomo2D/commit/97178e89f8e2)

## 2026-W05 · 12–18 October

- First systematic compression experiments
- Begin separate darkfield, flatfield and projection rate-distortion evaluation
- Darkfields are very particular : most images contain less than 256 values... yet those are encoded on 16bits
- [A couple first experiments](https://github.com/tdonnenfeld/tomo2D/commit/5b9cfe68d256).

## 2026-W06 · 19–25 October

- Considering HEVC codec for projections ( due to rotation movement)
  [Commit](https://github.com/tdonnenfeld/tomo2D/commit/ce8fa9ea5f1d).
  ![Rate distortion HEVC on projections](assets/rd_comparison.png)

## 2026-W07 · 26 October–1 November

- Comparison of HEVC, independent Kakadu and MCT;
- explored six-step grating interferometry data and Fourier harmonics
- Historical ten-projection comparison reports MCT gain of approximately 5.13 dB at nominal 0.25 BPS versus independent Kakadu.
  [RD comparison](assets/Kakadu_KakaduMCT_HEVC_rd.png).

## 2026-W08 · 2–8 November

Questions on how the full reconstruction RD experiment should be run

- Flat fields and dark fields should be compressed or not ?
- First experiments we'll leave aside DF/FF

Extracting Endor code into scripts so it can be run on hefest
First operations on hefest SLURM cluster

## 2026-W09 · 9–15 November

11 November: initial reconstruction pipeline and full-resolution stage image comparisons. Simplified visual figures.
Creation of [tomo-mct-pipeline](https://github.com/tdonnenfeld/tomo-mct-pipeline) repo: the idea is to have a pipeline to distort projection images and then reconstruct the tomo volume with them will doing the same with untouched projections.
Then compare both reconstructed volume and assess distortion in this domain.

## 2026-W10 · 16–22 November

First experiments on subsampled data for full reconstruction, using tomo-mct-pipeline

- subsampled bitrate sweeps
- reconstructed-volume comparison
- ENDOR absorbance only workflow + automatic COR

## 2026-W11 · 23–29 November

Starting to look at the distortion at each step of the reconstruction pipeline, not only the raw projections and the final volume

- Projection -> normalization -> absorbance -> padding -> reconstruction.
- What is the impact of padding on the reconstruction error ?
- Prepared datasets with different numbers of detector rows so we can test on smaller slabs instead of reconstructing the whole volume each time.
- Working on MSE computation on large volumes (float64, in chunks) and range-normalized MSE to account for the different data ranges at each step.
- Preparing containers and scripts to run the same experiments on Hefest.

## 2026-W12 · 30 November–6 December

Working on getting our reconstruction pipeline as close as possible to the one used at ALBA.

- Integration of the ALBA center of rotation calibration and normalization.
- Comparison of sinograms and error maps at different steps of the pipeline.
- Still some questions on the differences in COR and normalization between our pipeline and ENDOR.
- fixed the loading of local TIFF files in the ENDOR workflow on Hefest.
- Launched a full independent ENDOR reference reconstruction for SAMPLE_0002

## 2026-W13 · 7–13 December

- Full reconstruction and compression sweep on SAMPLE_0002 on Hefest
- Comparison with a subsampled version of the same acquisition.

Can we actually use a few rows to get representative RD results ?
Need to compare the same slices and achieved bitrates before concluding.

Padding experiment on SAMPLE_0001 :

- Trying to separate the distortion coming from the detector data and the one coming from the padded part.
- At target compression ratio 16: total NMSE = 3.49e-6, padding-only NMSE = 2.69e-8.
- The two contributions don't simply add up to the total MSE (there is also a cross term). Need to check on other samples / ratios.

Starting to consolidate tomo2D and the reconstruction experiments into tomo-compression.
Too many separate repos and scripts to maintain, and struggling to find results from beginning

## 2026-W14 · 14–20 December

Continuing the consolidation of tomo-compression.
The idea is to have four main studies with their own entry point, using the same library for the common operations :

- S01 : characterization of the data
- S02 : RD on raw projections
- S03 : error propagation through to the reconstructed volume
- S04 : validation of the reconstruction / experimental methodology

Testing S01, S02 and S03 on small subsampled acquisitions on Palma before running larger experiments on Hefest.

- Preparing a more systematic S02 RD sweep on the six ALBA samples (40 projections per sample, from 0.25 to 8 bps).
- Full compression / reconstruction outputs available on Hefest for SAMPLE_0005 and SAMPLE_0006.
- Using AI to find a way to plot the data already in the database - currently a bit ugly
