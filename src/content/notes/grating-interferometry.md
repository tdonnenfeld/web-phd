# Exploratory notes — grating interferometry

October–November 2026. Former experiment E03 (GI Fourier truncation); E13 (phase retrieval protocol not recovered) is also deferred, without assuming that all phase retrieval work concerns GI.

Six phase steps were analyzed along the phase dimension. Historical Fourier truncation results:

| Retained nonredundant harmonics | Scalar-count reduction | PSNR (dB) |
|---|---:|---:|
| 1 | 6 | 21.713 |
| 2 | 2 | 35.762 |
| 3 | 1.2 | 46.157 |
| 4 | 1 | 150 (capped) |

These are preliminary estimates, not measured compressed-file ratios. Physical-channel fidelity and coefficient precision were not validated. This is not an active research study.

Original evidence: [tomo2D report](https://github.com/tdonnenfeld/tomo2D/blob/2eec663d1b5b16f31796fd0c57c9dbfe60b55936/out/results.md), [Fourier analysis commit](https://github.com/tdonnenfeld/tomo2D/commit/2eec663d1b5b16f31796fd0c57c9dbfe60b55936). Database results and scientific code remain intact.
