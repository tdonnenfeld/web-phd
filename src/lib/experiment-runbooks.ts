/** Manual recipes only; no web-triggered jobs. Keep commands aligned with the scientific and execution repositories. */
export const runbooks: Record<string, {environment:string; prerequisites:string; command:string; outputs:string; caveat:string}> = {
  "E01a": {
    "environment": "Workstation / Hefest",
    "prerequisites": "Set DATA to an authorized full-resolution PCO_EDGE acquisition, OUT to a fresh absolute result directory. Install tomo-compression in its scientific environment (pip install -e .). No codec required.",
    "command": "for kind in darkfield flatfield tomography; do\n  tomocomp characterize \"$DATA\" --pattern \"PCO_EDGE_${kind}_data_*.tiff\" --out \"$OUT/$kind\"\ndone",
    "outputs": "frames.csv, summary.csv, characterization.png per image kind. Full scan can be expensive; add --limit 10 for a pilot.",
    "caveat": "Current implementation; compare historical entropy conventions before asserting equivalence."
  },
  "E01e": {
    "environment": "Workstation",
    "prerequisites": "Same DATA and OUT as E01a; use consecutive TIFFs in sorted acquisition order.",
    "command": "tomocomp characterize \"$DATA\" --pattern 'PCO_EDGE_tomography_data_*.tiff' --out \"$OUT/prediction\"",
    "outputs": "frames.csv and summary.csv (prediction residual statistics). Repeat for flatfield and darkfield.",
    "caveat": "Shares the characterization command; not a separate pipeline."
  },
  "E01b": {
    "environment": "Workstation / Hefest",
    "prerequisites": "Use DATA and OUT as above. Install licensed Kakadu and export KAKADU_DIR. Optional Grok support needs its own validated environment.",
    "command": "tomocomp projection-rd \"$DATA\" --pattern 'PCO_EDGE_darkfield_data_*.tiff' --codecs kakadu --rates 0.25 0.5 1 2 4 --out \"$OUT/darkfield-rd\"",
    "outputs": "rd.csv and rd.png. Compare achieved BPS and consistent PSNR aggregation.",
    "caveat": "Current implementation; start with --limit 10 before full scan."
  },
  "E01c": {
    "environment": "Workstation / Hefest",
    "prerequisites": "Use DATA and OUT as above. Install licensed Kakadu and export KAKADU_DIR. Optional Grok support needs its own validated environment.",
    "command": "tomocomp projection-rd \"$DATA\" --pattern 'PCO_EDGE_flatfield_data_*.tiff' --codecs kakadu --rates 0.25 0.5 1 2 4 --out \"$OUT/flatfield-rd\"",
    "outputs": "rd.csv and rd.png. Compare achieved BPS and consistent PSNR aggregation.",
    "caveat": "Current implementation; start with --limit 10 before full scan."
  },
  "E01d": {
    "environment": "Workstation / Hefest",
    "prerequisites": "Use DATA and OUT as above. Install licensed Kakadu and export KAKADU_DIR. Optional Grok support needs its own validated environment.",
    "command": "tomocomp projection-rd \"$DATA\" --pattern 'PCO_EDGE_tomography_data_*.tiff' --codecs kakadu --rates 0.25 0.5 1 2 4 --out \"$OUT/tomography-rd\"",
    "outputs": "rd.csv and rd.png. Compare achieved BPS and consistent PSNR aggregation.",
    "caveat": "Current implementation; start with --limit 10 before full scan."
  },
  "E02a": {
    "environment": "Workstation / Hefest",
    "prerequisites": "Set YUV to the original ten-frame 2048×2048 monochrome uint16 YUV sequence, HM_ENCODER to the HM executable, HM_CONFIG to its configuration file; set OUT.",
    "command": "tomocomp hevc-rd \"$YUV\" --encoder \"$HM_ENCODER\" --config \"$HM_CONFIG\" --width 2048 --height 2048 --frames 10 --qp 7 12 17 22 --out \"$OUT/hevc\"",
    "outputs": "rd.csv and local encoded/decoded files.",
    "caveat": "Original YUV and HM binary/configuration must be recovered for exact replay; not registered on Palma."
  },
  "E02b": {
    "environment": "Workstation / Hefest",
    "prerequisites": "Use the same ten original full-resolution TIFF projections and matching YUV for HEVC. Set DATA, OUT and KAKADU_DIR.",
    "command": "tomocomp projection-rd \"$DATA\" --pattern 'PCO_EDGE_tomography_data_*.tiff' --codecs kakadu mct --limit 10 --group-size 10 --rates 0.25 0.5 1 1.5 2 --out \"$OUT/codec-comparison\"",
    "outputs": "rd.csv and rd.png; combine with E02a at achieved BPS.",
    "caveat": "Ten-frame pilot, not exact replay. Historical MCT transform/offset and input identity need verification."
  },
  "E04": {
    "environment": "Hefest",
    "prerequisites": "Run from ~/phd-experiments. Check that the scientific checkout, reconstruction SIF, licensed Kakadu and full sample 2 acquisition are available. Confirm geometry, scheduler limits and disk capacity.",
    "command": "cd ~/phd-experiments\nsbatch --array=2%1 --mem=240G --time=24:00:00 slurm/hefest_full_compression.sh \"$HOME/tomo-compression\" \"$HOME/containers/tomo-reconstruction.sif\"",
    "outputs": "/data/checkpoints/$USER/full_compression/sample_0002/JOB_2; metrics, codestream-derived rate results and volumes.",
    "caveat": "Calibrated full-acquisition MCT sweep, not the original independent codecomp benchmark. Proposed memory request based on previous >200 GiB usage; verify partition limits."
  },
  "E05": {
    "environment": "Workstation / Hefest",
    "prerequisites": "Set REF and RECON to existing reference and decoded reconstruction TIFF files; set BPS to the measured bitrate (one per reconstruction), OUT to a fresh directory. Identical geometry and reconstruction settings required.",
    "command": "tomocomp compare --reference \"$REF\" --reconstructed \"$RECON\" --bps \"$BPS\" --output \"$OUT/volume-comparison\"",
    "outputs": "summary.csv, slices.csv, reference_range.json and comparison figures.",
    "caveat": "Use E04/E11 outputs where geometry matches; do not compare unmatched volumes."
  },
  "E06": {
    "environment": "Hefest",
    "prerequisites": "Run from ~/phd-experiments. Prepared sample_0002/quick_4rows dataset, scientific checkout and reconstruction SIF required.",
    "command": "cd ~/phd-experiments\nbash experiment.sh slab 2 quick_4rows\nbash experiment.sh status",
    "outputs": "/data/checkpoints/$USER/subsample_compression/sample_0002/quick_4rows/JOB; metrics.csv, propagation.csv, geometry.json, complete.json.",
    "caveat": "Recommended current-code regression against historical job 762. Six ratios."
  },
  "E07": {
    "environment": "Palma via GitHub CLI",
    "prerequisites": "Authenticated gh; Palma runner and both scientific repositories available.",
    "command": "gh workflow run palma-validation.yml -R tdonnenfeld/phd-experiments --ref main",
    "outputs": "/opt/services/phd-data/results/palma-comparison-RUN-ATTEMPT; JSON cross-backend and repeatability reports.",
    "caveat": "Compares current checked-out backends, not exact historical replay."
  },
  "E08": {
    "environment": "Palma / Hefest",
    "prerequisites": "Palma needs samples 1 and 6 with 4, 16 and 32 detector rows. For compressed matched-slice validation, compare E06 with E04 using identical raw rows, geometry and achieved rates.",
    "command": "gh workflow run palma-slab-convergence.yml -R tdonnenfeld/phd-experiments --ref main",
    "outputs": "/opt/services/phd-data/results/slab-convergence-RUN-ATTEMPT; diagnostic reports and figures.",
    "caveat": "Uncompressed convergence only; compressed slab equivalence remains open."
  },
  "E09": {
    "environment": "Palma via GitHub CLI",
    "prerequisites": "Authenticated gh, six prepared four-row datasets and existing Palma Python environment.",
    "command": "gh workflow run palma-reconstruction-diagnostics.yml -R tdonnenfeld/phd-experiments --ref main\ngh workflow run palma-alba-reconstruction.yml -R tdonnenfeld/phd-experiments --ref main",
    "outputs": "Local diagnostic results on Palma; recorded COR cases and reconstruction comparisons.",
    "caveat": "Calibration diagnostics, not compression experiments."
  },
  "E10": {
    "environment": "Palma via GitHub CLI",
    "prerequisites": "Six prepared four-row datasets, existing Palma environment.",
    "command": "gh workflow run palma-reconstruction-ablation.yml -R tdonnenfeld/phd-experiments --ref main",
    "outputs": "/opt/services/phd-data/results/reconstruction-ablation-RUN-ATTEMPT; normalization/COR comparisons.",
    "caveat": "Use paired geometry when interpreting normalization effect."
  },
  "E11": {
    "environment": "Hefest",
    "prerequisites": "From ~/phd-experiments. Set ENDOR_SIF to original compatible ENDOR image and SOURCE to sample 2 measurement directory or scan_info.h5. Set OUT_TIFF to a new absolute filename under /data. Check memory and disk limits.",
    "command": "cd ~/phd-experiments\nsbatch --mem=240G slurm/hefest_full_reconstruction.sh \"$ENDOR_SIF\" \"$SOURCE\" \"$OUT_TIFF\" --sample 2 --normalization advanced",
    "outputs": "Uncompressed float32 reference TIFF; historical job 680.",
    "caveat": "Proposed memory request based on prior run; exact container identity needs verification. Compare numerically against the batched reference."
  },
  "E12": {
    "environment": "Palma via GitHub CLI",
    "prerequisites": "Prepared sample_0001/slab_32rows; existing licensed codec and runner. Workflow pins a reviewed scientific revision.",
    "command": "gh workflow run palma-reference-padding.yml -R tdonnenfeld/phd-experiments --ref main",
    "outputs": "/opt/services/phd-data/results/reference-padding-RUN-ATTEMPT; padding_ratio_*.csv, metrics.csv, complete.json.",
    "caveat": "Both historical computations succeeded; artifact upload alone failed. Compare component errors and cross term."
  },
  "E14": {
    "environment": "Palma via GitHub CLI",
    "prerequisites": "Six prepared four-row datasets. Existing pinned scientific environment and Kakadu.",
    "command": "gh workflow run palma-calibrated-propagation.yml -R tdonnenfeld/phd-experiments --ref main",
    "outputs": "/opt/services/phd-data/results/calibrated-propagation-RUN-ATTEMPT/study; aggregated CSVs and figures.",
    "caveat": "Historical run 47102742918. To test current code instead, use scripts/run_propagation.sh calibrated-propagation with a reviewed current checkout; see execution README."
  },
  "E15": {
    "environment": "Workstation / Palma",
    "prerequisites": "Set SLAB to a prepared detector slab, OUT to fresh output root, KAKADU_DIR to licensed binaries. Activate TomoPy environment.",
    "command": "for method in independent stacked mct; do\n  tomocomp experiment --data \"$SLAB\" --method \"$method\" --ratios 4 8 --slices 0 --out \"$OUT/$method\" --no-reconstruction-tiff\ndone",
    "outputs": "metrics.csv, summary.csv, propagation figures per method.",
    "caveat": "Same geometry for all methods; this small runner is not the calibrated full runner. Compare matched achieved BPS."
  }
};
