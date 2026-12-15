# Scientific observations

PostgreSQL is the shared scientific database. Observations are not grouped by
execution when queried. The run is retained only for provenance and repetitions.

Initialize with `npm run db:init`. The existing ResearchStudy table is retained
temporarily so the existing read-only results page and CLI continue to work.
No data is dropped at startup.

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
Required dimension validation and metric registration are responsibilities of
the upcoming ingestion implementation, not yet enforced by this schema.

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
dataset files are not part of this database reset. This PR does not execute
a reset, alter deployment credentials, or implement an ingestion API.
