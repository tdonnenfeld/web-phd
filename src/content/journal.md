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

![Projection](../assets/PCO_EDGE_tomography_data_0000.png)
![Normalized Projection](../assets/PCO_EDGE_tomography_data_0000_normalized.png)

## 2026-W03 · 28 September–4 October

- Successful first Kakadu roundtrip on SAMPLE_0001, 2048 × 2048 uint16
- Getting familiar with globus ( see obsidian )
- Documented typical acquisition of 200 darks, 200 flats and 2,000 projections
- Exploratory frame analysis and Grok integration : comparison between JPEG2000 BloscGrok implem and Kakadu implementation
  resolved native library compatibility issue and verified lossless synthetic roundtrip. Evidence: dated research discussions.

![Projection Histogram and per slice entropy](../assets/dataset_overview.png)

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
  ![Rate distortion HEVC on projections](../assets/rd_comparison.png)

## 2026-W07 · 26 October–1 November

- Comparison of HEVC, independent Kakadu and MCT;
- explored six-step grating interferometry data and Fourier harmonics
- Historical ten-projection comparison reports MCT gain of approximately 5.13 dB at nominal 0.25 BPS versus independent Kakadu.
  [RD comparison](../assets/Kakadu_KakaduMCT_HEVC_rd.png).

## 2026-W08 · 2–8 November

Questions on how the full reconstruction RD experiment should be run

- Flat fields and dark fields should be compressed or not ?
- First experiments we'll leave aside DF/FF

Extracting Endor code into scripts so it can be run on hefest
First operations on hefest SLURM cluster

## 2026-W09 · 9–15 November

11 November: initial reconstruction pipeline and full-resolution stage image comparisons. Simplified visual figures.
Evidence: [pipeline initialization (private GitHub)](https://github.com/tdonnenfeld/tomo-mct-pipeline/commit/248e1cae003d493950065e4deff9a340867ff448), [stage plots (private GitHub)](https://github.com/tdonnenfeld/tomo-mct-pipeline/commit/e930293ab241de203e019fe6cc30afe3a86999be).

## 2026-W10 · 16–22 November

16–17 November: subsampled bitrate sweeps, streaming reconstructed-volume comparison, ENDOR absorbance workflow, automatic COR and grayscale TIFF export. Fixed reference display range and inspection of extreme-error slices.
Evidence: [ENDOR workflow (private GitHub)](https://github.com/tdonnenfeld/tomo-mct-pipeline/commit/3c1f96a9b050fb43ae6831d2fdd93cb1bed8b68e), [volume comparison (private GitHub)](https://github.com/tdonnenfeld/volcomp/commit/74bb9b5cfd08fd98e2e88e5f4fa5e581ed25a11d), [fixed display range (private GitHub)](https://github.com/tdonnenfeld/volcomp/commit/d94cfe4d537334e893ce3d7c8115fde94ecb1806).

## 2026-W11 · 23–29 November

23 November: stage-wise error curves including detector padding. 24 November: prepared datasets; 26 November: variable slab heights, bounded float64 MSE and standardized range-normalized MSE; cluster TIFF codec protocol. 27–29 November: unified backend regression workflow and preparation container.
Evidence: [stage analysis (private GitHub)](https://github.com/tdonnenfeld/tomo-mct-pipeline/commit/a32bfebf06a2ae85aef157d3d1e7c14f16f2852d), [variable detector rows (private GitHub)](https://github.com/tdonnenfeld/tomo-mct-pipeline/commit/26084674bacec89b8d588e8984bf7e0556ea0836), [MSE/NMSE (private GitHub)](https://github.com/tdonnenfeld/volcomp/commit/62844b6969d0313589fba48913425a9de091ae7c), [preparation container (private GitHub)](https://github.com/tdonnenfeld/phd-experiments/commit/227072d7cf3fc7bb6fc86055416a6dc1b713feb9).

## 2026-W12 · 30 November–6 December

Integrated ALBA rotation-center calibration and advanced normalization; representative stage sinograms and error maps. 4 December: fixed local TIFF loading for independent ENDOR reference on Hefest. Full reconstruction job 680 subsequently reported completed, but exact completion date not verified here. COR discrepancy and normalization sensitivity under study.
Evidence: [advanced normalization (private GitHub)](https://github.com/tdonnenfeld/tomo-compression/commit/c7ba844d7b611276f8fd32f916b804d024e19e48), [calibrated visual pipeline (private GitHub)](https://github.com/tdonnenfeld/tomo-compression/commit/618fe49fb0a2cf0d22ac885bed1599e79ed53781), [local TIFF loading (private GitHub)](https://github.com/tdonnenfeld/phd-experiments/commit/79ac05749fd8ab884d9aef6a587cfba3e9244f1c).

## 2026-W13 · 7–13 December

Full sample 2 reconstruction and compression sweep recorded (Hefest 680, 748_2); four-row comparison 762. Padding ablation on sample 1 at target ratio 16: recorded total NMSE 3.4954e-6 and padding-only NMSE 2.6920e-8; these are component energies, not additive fractions without the cross term. Slab representativity remains preliminary. Consolidated original tomo2D evidence, scientific package and notebook; simplified execution.
Evidence: [major runs](https://github.com/tdonnenfeld/phd-experiments/blob/a7070506dc9d7a0017f8de8e5a19e8856a0a1a3e/results/index.md), [padding workflow run](https://github.com/tdonnenfeld/phd-experiments/actions/runs/48336639244), [findings](https://github.com/tdonnenfeld/phd-experiments/blob/a7070506dc9d7a0017f8de8e5a19e8856a0a1a3e/docs/FINDINGS.md). Exact cluster metrics and run completion timestamps need verification.

## 2026-W14 · 14 December (partial week)

Retrospective journal reconstruction and maintenance simplification. Next scientific work: verify slab representativity at matched achieved rates and geometry, and validate padding decomposition across samples. These are planned questions, not completed findings.
