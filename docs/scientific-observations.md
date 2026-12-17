# Scientific observations

PostgreSQL is the shared scientific database. Observations are not grouped by
execution when queried. The run is retained only for provenance and repetitions.

Initialize with `npm run db:init`. Only the scientific observation schema is initialized. Existing historical tables are not modified or dropped.

## Contract

- metric_definitions: stable metric identifier, unit, definition, required
  dimension names. Use distinct identifiers for distinct formulas (e.g.
  range_normalized_mse versus energy_normalized_mse).
- scientific_runs: globally unique execution identifier (e.g. hefest-748_2)
  and JSON metadata including source, software revisions and configuration.
- observations: finite numerical value and JSON dimensions, including all
  scientific conditions needed to compare measurements. Use canonical names
  and types (e.g. sample_0002, requested_ratio as a number). Include dataset
  variant, compression domain, reference identity and reconstruction settings
  where relevant. Include slice or repetition index when needed.
- scientific_observations: cross-run query view including units and provenance.

The uniqueness constraint prevents duplicate observations within one run.
Different runs can legitimately measure the same conditions. Consumers must
choose a repetition policy before averaging; no automatic pooling or overwrite.
The ingestion endpoint validates registered metric names, finite values and required dimensions. Add metric definitions in src/lib/observations.ts when introducing new scientific measurements.

Example query:

```sql
SELECT dimensions->>'sample' AS sample,
       (dimensions->>'bps')::double precision AS bps,
       value, run_id
FROM public.scientific_observations
WHERE metric = 'range_normalized_mse'
  AND dimensions @> '{"stage":"reconstruction","codec":"kakadu","cor_mode":"alba","normalization":"advanced","variant":"full"}'
ORDER BY sample, bps;
```

## Reset

For a clean start, provision an empty database dedicated to web-phd (or
explicitly reset only that database after verifying its identity), point
DATABASE_URL at it, and run db:init. Never reset the shared PostgreSQL server
or another application's database. Existing Markdown content and external
dataset files are not part of this database reset. The reset remains an explicit operator action.

## Publish

Set RESULTS_URL to the complete endpoint URL and RESULTS_WRITE_TOKEN to the
private write token. See deployment.md for network access. The Python script
uses only the standard library, batches by run, and can be copied to any worker.

```bash
python3 scripts/publish.py --historical results/hefest/full_compression
python3 scripts/publish.py --projection-rd results/hefest/studies
python3 scripts/publish.py --full-compression --dry-run results/hefest/studies
python3 scripts/publish.py --full-compression results/hefest/studies
python3 scripts/publish.py observations.jsonl
```

The unified S03 importer reads completed full-acquisition Hefest run directories
(with their command, scientific commit, container checksum, geometry and
completion marker). It validates the full stage, transition and slice
coverage before publishing. The new S03 run IDs are distinct from historical
runs, and the codec profile and same-pipeline reference are explicit; do not
pool them with the historical acquisition-wide MCT runs by sample and bitrate
alone. For the verified scientific revision `9d994539a785a9590a297b34cf12b2b2879a578f` (Hefest job 974), which predates the codec metadata fields, the importer records the acquisition-wide four-component, two-level reversible-transform, rate-limited codestream documented in that revision, instead of the later independent-group S02 profile. Other revisions without codec metadata are rejected. The dry run performs no database writes. Existing S01 summary JSONL
and historical S04.1 spatial-representativeness observations are independent
of this importer.

Generic JSONL records contain run_id, metadata, metric, value and dimensions.
Repeated publication of identical observations is safe; conflicting values or
run metadata fail rather than overwrite. Batches commit independently so retry
a failed upload using the original input. For historical import use only the
five known full-compression runs with ALBA COR and advanced normalization;
verify their reference configuration against the source before interpreting
cross-sample results. The legacy sample 0001 is intentionally excluded.


## Study figures

Each study page contains one live figure using the shared results visualization component. The fixed protocol is taken from `scientific_runs.metadata.protocol`; sample choices are restricted to observations matching that figure. No additional results are stored.

| Study | Protocol | Metric | X dimension | Other dimensions |
| --- | --- | --- | --- | --- |
| S01 | characterization | entropy | stage (image type) | representation: original or prediction_residual; variant |
| S02 | projection_rd | psnr_db | bps | stage: projection; image_kind: tomography; codec |
| S03 | full_compression | range_normalized_mse | stage | variant: full; requested_ratio |
| S04 | slab_convergence | mse | variant | stage: reconstruction; reference: slab_32rows; same physical detector row |

S01 and S04 require their own historical imports; a missing-data message is intentional until measurements are available. S04 is a convergence diagnostic against the 32-row reference, not a proof of compressed or full-acquisition equivalence. The generic /data explorer remains available for arbitrary figures.


## Data visualizer workflow and performance

Use the experiment presets on the Data page for the main scientific questions.
Axes and filters remain adjustable; the preset is not a new experiment or a
stored observation. Color, line style and panels are independent display
choices. Panels share the axis limits. The raw observations table loads only
when requested.

- The explorer caches the axis catalog and distinct condition metadata for up
  to 60 seconds, coalescing concurrent requests. Successful ingestion of new
  observations invalidates the process cache; other processes and direct SQL
  imports see new options after the TTL. Measurement values are always
  queried on demand. No result rows are overwritten or averaged.
- The existing schema remains unchanged apart from additive expression and
  composite indexes. Run `npm run db:init` against the intended database
  to install them if already deployed; the indexes are safe to apply repeatedly.
  Measure representative requests with the browser's Network panel and
  `Server-Timing` response headers. Slow visualization API requests (>200 ms)
  are logged without filters, credentials or numerical data. Use EXPLAIN
  (ANALYZE, BUFFERS) for live query plans before adding more indexes.
- The visualizer filters by canonical typed JSONB conditions and provenance.
  Missing legacy metadata is displayed as unspecified rather than inferred.
  Select a reference, codec profile and run explicitly when interpretations
  depend on them.
- Numerical slice curves are displayed with an extrema-preserving preview
  when dense. The point count indicates this. CSV exports contain every
  queried observation, including points excluded by log scale; SVG and print
  export the visible preview. Summary statistics use all points within each
  run and scientific-condition series (no implicit repetition pooling).
- Optional matched-rate codec comparisons require the same sample, execution,
  and non-codec dimensions, with exactly one curve for each selected codec.
  The candidate is compared with baseline values interpolated linearly in
  log bitrate, only within the measured overlap. Difference means candidate
  minus baseline; ratio means candidate divided by baseline (undefined when
  baseline is zero). The derived CSV includes the two codec configurations.
  This cannot match separate runs or resolve ambiguous configurations.
- The PSNR-only optional BD-rate integrates piecewise-linear log-rate vs
  quality over their common interval. It requires at least four strictly
  monotonic achieved-rate points in both curves and does not extrapolate.
  Negative percentages indicate a bitrate saving at equal PSNR. This is
  intentionally not the traditional cubic-interpolation variant.
  Derived curves and statistics never modify database values.
