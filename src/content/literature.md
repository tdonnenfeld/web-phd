# Literature

Working bibliography on computed tomography, compression and reconstruction. Bibliographic information and reading notes are transcribed from the source CSV; missing fields are left unspecified.

## Impact of Lossy Compression of X-Ray Projections on Reconstructed Tomographic Slices

- **Authors:** F. Marone, J. Vogel & M. Stampanoni
- **Year:** 2020
- **Journal:** J. Synchrotron Rad.
- **Image type:** Absorption CT
- **Status:** Read

**Notes**

- Lossless compression: typically < 2× due to high-entropy detector noise
- Tested on raw projections before correction/reconstruction
- Methods: JPEG 2000, JPEG XR, bzip2 + LSB quantization
- Quality measured on reconstructed slices using SSIM/MSSIM
- 3–4× compression generally possible without visible reconstruction degradation
- Up to 6–8× with Paganin phase retrieval, thanks to smoother processed data

## About a Method for Compressing X-Ray Computed Microtomography Data

- **Authors:** L. Mancini, G. Kourousias, F. Billè, F. De Carlo & A. Fidler
- **Year:** 2018
- **Journal:** Measurement Science and Technology
- **Image type:** Synchrotron μCT
- **Status:** Read

**Notes**

- JPEG XR used to reach around 3.3x compression / Gives a procedure to select a compressoin level : based on "virtual scan" : compress a single sinogram , reconstruct slice from it and evaluate / "It has been noticed that the slices for the phase retrieved data sets presented a slower degradation as a function of the compression level if compared with the same data sets without phase retrieval"

## ROIX-Comp: Optimizing X-ray Computed Tomography Imaging Strategy for Data Reduction and Reconstruction

- **Authors:** A. Singh et al.
- **Year:** 2026
- **Journal:** SCA/HPCAsia 2026 (ACM)
- **Image type:** X-ray CT (synchrotron)
- **Status:** Not read

**Notes**

- X-ray CT (synchrotron)

## Perceptual Evaluation of Lossy Compression Techniques in Synchrotron Tomography: Bridging Visual and Quantitative Measures

- **Authors:** F. Guzzi, G. Kourousias, A. Hafner, A. Gianoncelli & F. Billè
- **Year:** 2024
- **Journal:** IWORID 2024 (conference poster)
- **Image type:** Synchrotron μCT
- **Status:** Not read

## Lossy Compression for Computed Tomography Datasets

- **Authors:** J. Vogel
- **Year:** 2017
- **Journal:** Paul Scherrer Institut (technical report)
- **Image type:** Synchrotron CT
- **Status:** Not read

## Understanding and Controlling the Effect of Lossy Raw Data Compression on CT Images

- **Authors:** A. S. Wang & N. J. Pelc
- **Year:** 2009
- **Journal:** Medical Physics
- **Image type:** Medical CT
- **Status:** Not read

## Distributed Tomographic Reconstruction with Quantization

- **Authors:** R. Miao, S. Aslan, E. Koyuncu & D. Gürsoy
- **Year:** 2026
- **Journal:** Journal of Parallel and Distributed Computing
- **Image type:** Tomography (benchmark images)
- **Status:** Not read

## A New Method for Computed Tomography Image Compression Using Adjacent Slice Data

- **Authors:** H. Lee et al.
- **Year:** 1993
- **Journal:** Investigative Radiology
- **Image type:** Medical CT
- **Status:** Not read

## Objective Index of Image Fidelity for JPEG2000 Compressed Body CT Images

- **Authors:** Y. H. Kim et al.
- **Year:** 2009
- **Journal:** Medical Physics
- **Image type:** Medical CT
- **Status:** Not read

## TomoPy: A Framework for the Analysis of Synchrotron Tomographic Data

- **Authors:** D. Gürsoy et al.
- **Year:** 2014
- **Journal:** J. Synchrotron Rad.
- **Image type:** Synchrotron CT
- **Status:** Read

**Notes**

- Describes a framework split into 3 phases : Preprocessing, Reconstruction, Postprocessing

## Computed Tomography Image Compressibility and Limitations of Compression Ratio-Based Guidelines

- **Authors:** J.-F. Pambrun & R. Noumeir
- **Year:** 2015
- **Journal:** J. Digit. Imaging
- **Image type:** Medical CT
- **Status:** Not read

## Real-Time Diffraction Computed Tomography Data Reduction

- **Authors:** J. Kieffer, S. Petitdemange & T. Vincent
- **Year:** 2018
- **Journal:** J. Synchrotron Rad.
- **Image type:** Diffraction CT (XRD-CT)
- **Status:** Not read

## D-CNN and VQ-VAE Autoencoders for Compression and Denoising of Industrial X-Ray Computed Tomography Images

- **Authors:** B. Hejazi et al.
- **Year:** 2026
- **Journal:** ECAI 2025 proceedings / FAIA
- **Image type:** Industrial XCT
- **Status:** Not read

## Data Reduction and Processing for Photon Science Detectors

- **Authors:** D. Pennicard, V. Rahmani & H. Graafsma
- **Year:** 2024
- **Journal:** Frontiers in Physics
- **Image type:** Photon science / synchrotron detectors
- **Status:** Not read
