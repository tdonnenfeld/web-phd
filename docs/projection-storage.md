# Projection and historical studies in PostgreSQL

The existing ResearchStudy model stores numerical tables in PostgreSQL JSONB and original figure digests in metadata. No extra DB or runner credentials are required. Figures use the existing content-addressed artifact storage.

Discover local studies from the Experiments page after the run directory is complete under PHD_RESULTS_DIR. Palma directory names are projection-RUN_ID-ATTEMPT; cluster imports use projection-cluster-RUN_ID (where RUN_ID is the original manifest run_id). Copy cluster results into a temporary directory on Palma and rename it only when complete. Historical imports use historical-tomo2d, staged by phd-experiments. The importer validates manifests, names, expected output files and historical checksums. Existing IDs are immutable; copy new runs to distinct IDs rather than modifying old results.

Projection data and the historical raw metric/sample tables can be plotted or inspected in the study explorer. Non-finite PSNR is retained as a string, not converted to zero. Historical metrics are not normalized or relabeled as modern achieved BPS. Raw projections, volumes and the original DuckDB binary are not inserted into PostgreSQL.

Deploy the updated Web app before discovery, ensure PHD_ARTIFACTS_DIR and PHD_RESULTS_DIR are mounted, and include both PostgreSQL and the artifact directory in backups. No Prisma migration is needed.
