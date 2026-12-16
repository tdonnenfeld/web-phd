# Weekly research history

Retrospective compiled 2026-12-14. Dates refer to documented activity, not necessarily the first successful experiment. Git commits establish code/report availability, not numerical validation. Early September evidence is sparse. Review against original notes and cluster logs before citing in a thesis.

## 2026-W38 · 15–20 September
Doctorate started 15 September. ALBA scan_info.h5 was retrieved through Globus on 14 September, immediately before the start. No completed compression experiment established for this week. Evidence: dated research correspondence/discussion.

## 2026-W39 · 21–27 September
Arranged access to ALBA FaXToR TOMO samples 0001–0006; identified PCO_EDGE projections, flatfields and darkfields. Defined the initial comparison: compress raw projections, reconstruct both reference and decoded data, compare reconstruction errors. Evidence: dated discussion, 27 September. Protocol proposed, not yet validated.

## 2026-W40 · 28 September–4 October
29 September: successful Kakadu roundtrip on SAMPLE_0001, 2048 × 2048 uint16; recorded output 6,752,171 bytes (12.878744 bits/sample). 30 September: documented typical acquisition of 200 darks, 200 flats and 2,000 projections. 4 October: exploratory frame analysis and Grok integration; resolved native library compatibility issue and verified lossless synthetic roundtrip. Evidence: dated research discussions. Synthetic compression is not an acquisition benchmark.

## 2026-W41 · 5–11 October
Initial entropy computations (7 October), persistent results and dataset indexing (7–8 October), refactoring and logging (10 October).
Evidence: [entropy commit](https://github.com/tdonnenfeld/tomo2D/commit/97178e89f8e2d35855ddf78c548104e8c6659560), [dataset persistence](https://github.com/tdonnenfeld/tomo2D/commit/1c984b974a9050271a4eeba270b3ca0e130437ae).

## 2026-W42 · 12–18 October
First systematic compression experiments recorded 16 October. Begin separate darkfield, flatfield and projection rate-distortion evaluation. Exact dates of individual measurements not established.
Evidence: [first experiments](https://github.com/tdonnenfeld/tomo2D/commit/5b9cfe68d25684cc8afabeb3a0305f3519460e9b).

## 2026-W43 · 19–25 October
Research meeting milestone recorded 20 October. Content and decisions of the meeting need confirmation from original notes.
Evidence: [meeting commit](https://github.com/tdonnenfeld/tomo2D/commit/ce8fa9ea5f1dd24b075b55790c304edc91625bce).

## 2026-W44 · 26 October–1 November
26 October: comparison of HEVC, independent Kakadu and MCT; explored six-step grating interferometry data and Fourier harmonics. Historical ten-projection comparison reports MCT gain of approximately 5.13 dB at nominal 0.25 BPS versus independent Kakadu. Small benchmark, metric and endianness checks pending.
Evidence: [RD comparison](https://github.com/tdonnenfeld/tomo2D/commit/e27484f6c53d88600a1f171587b957bce9975179).

## 2026-W45 · 2–8 November
Fourier analysis committed 2 November. Historical GI report gives scalar-count reduction of 6, 2, 1.2 and 1 retaining one to four nonredundant harmonics; corresponding PSNR 21.713, 35.762, 46.157 and capped 150 dB. Not compressed-file ratios; physical-channel fidelity remains to be evaluated.
Evidence: [Fourier analysis](https://github.com/tdonnenfeld/tomo2D/commit/2eec663d1b5b16f31796fd0c57c9dbfe60b55936), [original results](https://github.com/tdonnenfeld/tomo2D/blob/2eec663d1b5b16f31796fd0c57c9dbfe60b55936/out/results.md).

## 2026-W46 · 9–15 November
11 November: initial reconstruction pipeline and full-resolution stage image comparisons. Simplified visual figures.
Evidence: [pipeline initialization (private GitHub)](https://github.com/tdonnenfeld/tomo-mct-pipeline/commit/248e1cae003d493950065e4deff9a340867ff448), [stage plots (private GitHub)](https://github.com/tdonnenfeld/tomo-mct-pipeline/commit/e930293ab241de203e019fe6cc30afe3a86999be).

## 2026-W47 · 16–22 November
16–17 November: subsampled bitrate sweeps, streaming reconstructed-volume comparison, ENDOR absorbance workflow, automatic COR and grayscale TIFF export. Fixed reference display range and inspection of extreme-error slices.
Evidence: [ENDOR workflow (private GitHub)](https://github.com/tdonnenfeld/tomo-mct-pipeline/commit/3c1f96a9b050fb43ae6831d2fdd93cb1bed8b68e), [volume comparison (private GitHub)](https://github.com/tdonnenfeld/volcomp/commit/74bb9b5cfd08fd98e2e88e5f4fa5e581ed25a11d), [fixed display range (private GitHub)](https://github.com/tdonnenfeld/volcomp/commit/d94cfe4d537334e893ce3d7c8115fde94ecb1806).

## 2026-W48 · 23–29 November
23 November: stage-wise error curves including detector padding. 24 November: prepared datasets; 26 November: variable slab heights, bounded float64 MSE and standardized range-normalized MSE; cluster TIFF codec protocol. 27–29 November: unified backend regression workflow and preparation container.
Evidence: [stage analysis (private GitHub)](https://github.com/tdonnenfeld/tomo-mct-pipeline/commit/a32bfebf06a2ae85aef157d3d1e7c14f16f2852d), [variable detector rows (private GitHub)](https://github.com/tdonnenfeld/tomo-mct-pipeline/commit/26084674bacec89b8d588e8984bf7e0556ea0836), [MSE/NMSE (private GitHub)](https://github.com/tdonnenfeld/volcomp/commit/62844b6969d0313589fba48913425a9de091ae7c), [preparation container (private GitHub)](https://github.com/tdonnenfeld/phd-experiments/commit/227072d7cf3fc7bb6fc86055416a6dc1b713feb9).

## 2026-W49 · 30 November–6 December
Integrated ALBA rotation-center calibration and advanced normalization; representative stage sinograms and error maps. 4 December: fixed local TIFF loading for independent ENDOR reference on Hefest. Full reconstruction job 680 subsequently reported completed, but exact completion date not verified here. COR discrepancy and normalization sensitivity under study.
Evidence: [advanced normalization (private GitHub)](https://github.com/tdonnenfeld/tomo-compression/commit/c7ba844d7b611276f8fd32f916b804d024e19e48), [calibrated visual pipeline (private GitHub)](https://github.com/tdonnenfeld/tomo-compression/commit/618fe49fb0a2cf0d22ac885bed1599e79ed53781), [local TIFF loading (private GitHub)](https://github.com/tdonnenfeld/phd-experiments/commit/79ac05749fd8ab884d9aef6a587cfba3e9244f1c).

## 2026-W50 · 7–13 December
Full sample 2 reconstruction and compression sweep recorded (Hefest 680, 748_2); four-row comparison 762. Padding ablation on sample 1 at target ratio 16: recorded total NMSE 3.4954e-6 and padding-only NMSE 2.6920e-8; these are component energies, not additive fractions without the cross term. Slab representativity remains preliminary. Consolidated original tomo2D evidence, scientific package and notebook; simplified execution. 
Evidence: [major runs (private GitHub)](https://github.com/tdonnenfeld/phd-experiments/blob/a7070506dc9d7a0017f8de8e5a19e8856a0a1a3e/results/index.md), [padding workflow run (private GitHub)](https://github.com/tdonnenfeld/phd-experiments/actions/runs/48336639244), [findings (private GitHub)](https://github.com/tdonnenfeld/phd-experiments/blob/a7070506dc9d7a0017f8de8e5a19e8856a0a1a3e/docs/FINDINGS.md). Exact cluster metrics and run completion timestamps need verification.

## 2026-W51 · 14 December (partial week)
Retrospective journal reconstruction and maintenance simplification. Next scientific work: verify slab representativity at matched achieved rates and geometry, and validate padding decomposition across samples. These are planned questions, not completed findings.

## Deferred exploratory work

[Grating interferometry and phase retrieval notes](/notes/grating-interferometry). These are retained as notes, not active studies.
