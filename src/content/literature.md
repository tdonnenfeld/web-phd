# Literature

Working bibliography on computed tomography, compression and reconstruction. Bibliographic information and reading notes are transcribed from the source CSV; missing fields are left unspecified.

## Impact of Lossy Compression of X-Ray Projections on Reconstructed Tomographic Slices

- **Authors:** F. Marone, J. Vogel & M. Stampanoni
- **Year:** 2020
- **Journal:** J. Synchrotron Rad.
- **Image type:** Absorption CT
- **Status:** Read
- **PDF:** IMPACT_OF_LOSSY_COMPRESSION_OF_X_RAY_PROJECTIONS_ONTO_RECONSTRUCTED_TOMOGRAPHIC_SLICES.pdf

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
- **PDF:** ABOUT_A_METHOD_FOR_COMPRESSING_X_RAY_COMPUTED_MICROTOMOGRAPHY_DATA.pdf

**Notes**

- JPEG XR used to reach around 3.3x compression
- Gives a procedure to select a compressoin level : based on "virtual scan" : compress a single sinogram , reconstruct slice from it and evaluate
- "It has been noticed that the slices for the phase retrieved data sets presented a slower degradation as a function of the compression level if compared with the same data sets without phase retrieval"

## ROIX-Comp: Optimizing X-ray Computed Tomography Imaging Strategy for Data Reduction and Reconstruction

- **Authors:** A. Singh et al.
- **Year:** 2026
- **Journal:** SCA/HPCAsia 2026 (ACM)
- **Image type:** X-ray CT (synchrotron)
- **Status:** Not read
- **PDF:** ROIX_COMP_OPTIMIZING_X_RAY_COMPUTED_TOMOGRAPHY_IMAGING_STRATEGY_FOR_DATA_REDUCTION_AND_RECONSTRUCTION.pdf

**Notes**

- ROI-based compression of 2D X-ray projections before tomographic reconstruction, tested on 7 datasets with different object sizes and background complexity.
- Background subtraction using a reference image (or an estimated background) → 8-bit normalization for ROI detection → multi-Otsu thresholding → binary mask → extraction of the largest external contour.
- Store only the interval between the left and right contour boundaries of each detector row, with exact spatial coordinates. Decode by placing the pixels back into their original positions and restoring the reference background.
- Error-bounded quantization groups consecutive pixel values with overlapping tolerance intervals and replaces them with a common value. Gzip/Zstd compress these quantized values; SZ3/ZFP use their own error-control mechanisms.
- ROI extraction reduces the spatial domain by 4.06× on average (1.51–8.49× depending on the dataset). Without additional quantization, ROIX-Gzip reaches 18.39× on Ryugu, 12.34× better than standard Gzip.
- Larger error bounds give much higher compression ratios (up to 230.81× with ROIX-Zstd on Chicken at an absolute error bound of 15). Zstd is generally fast to compress and SZ3 fast to decompress.
- SSIM = 1 reported for lossless configurations on the compared 2D images; no quantitative lossy rate–distortion analysis on reconstructed tomographic slices or volumes. The large compression ratios are therefore not directly comparable with our raw 16-bit projection benchmarks.
- Interesting direction for the thesis: test how removing or quantizing the background affects reconstruction error inside the specimen. Particularly relevant for samples with large homogeneous backgrounds; low-contrast boundaries, irregular shapes and missed ROIs are potential issues.

## Perceptual Evaluation of Lossy Compression Techniques in Synchrotron Tomography: Bridging Visual and Quantitative Measures

- **Authors:** F. Guzzi, G. Kourousias, A. Hafner, A. Gianoncelli & F. Billè
- **Year:** 2024
- **Journal:** IWORID 2024 (conference poster)
- **Image type:** Synchrotron μCT
- **Status:** Not read
- **PDF:** PERCEPTUAL_EVALUATION_OF_LOSSY_COMPRESSION_TECHNIQUES_IN_SYNCHROTRON_TOMOGRAPHY_BRIDGING_VISUAL_AND_QUANTITATIVE_MEASURES.pdf

## Understanding and Controlling the Effect of Lossy Raw Data Compression on CT Images

- **Authors:** A. S. Wang & N. J. Pelc
- **Year:** 2009
- **Journal:** Medical Physics
- **Image type:** Medical CT
- **Status:** Not read
- **PDF:** UNDERSTANDING_AND_CONTROLLING_THE_EFFECT_OF_LOSSY_RAW_DATA_COMPRESSION_ON_CT_IMAGES.pdf

## A New Method for Computed Tomography Image Compression Using Adjacent Slice Data

- **Authors:** H. Lee et al.
- **Year:** 1993
- **Journal:** Investigative Radiology
- **Image type:** Medical CT
- **Status:** Not read
- **PDF:** A_NEW_METHOD_FOR_COMPUTED_TOMOGRAPHY_IMAGE_COMPRESSION_USING_ADJACENT_SLICE_DATA.pdf

## TomoPy: A Framework for the Analysis of Synchrotron Tomographic Data

- **Authors:** D. Gürsoy et al.
- **Year:** 2014
- **Journal:** J. Synchrotron Rad.
- **Image type:** Synchrotron CT
- **Status:** Read
- **PDF:** TOMOPY_A_FRAMEWORK_FOR_THE_ANALYSIS_OF_SYNCHROTRON_TOMOGRAPHIC_DATA.pdf

**Notes**

- Describes a framework split into 3 phases : Preprocessing, Reconstruction, Postprocessing

## Computed Tomography Image Compressibility and Limitations of Compression Ratio-Based Guidelines

- **Authors:** J.-F. Pambrun & R. Noumeir
- **Year:** 2015
- **Journal:** J. Digit. Imaging
- **Image type:** Medical CT
- **Status:** Not read
- **PDF:** COMPUTED_TOMOGRAPHY_IMAGE_COMPRESSIBILITY_AND_LIMITATIONS_OF_COMPRESSION_RATIO_BASED_GUIDELINES.pdf

## D-CNN and VQ-VAE Autoencoders for Compression and Denoising of Industrial X-Ray Computed Tomography Images

- **Authors:** B. Hejazi et al.
- **Year:** 2026
- **Journal:** ECAI 2025 proceedings / FAIA
- **Image type:** Industrial XCT
- **Status:** Not read
- **PDF:** D_CNN_AND_VQ_VAE_AUTOENCODERS_FOR_COMPRESSION_AND_DENOISING_OF_INDUSTRIAL_X_RAY_COMPUTED_TOMOGRAPHY_IMAGES.pdf
