-- Scientific schema; safe to apply repeatedly. Never deletes existing data.
-- Scientific observations are queried across runs. Run IDs are provenance only.
CREATE TABLE IF NOT EXISTS public.metric_definitions (
  metric TEXT PRIMARY KEY CHECK (metric ~ '^[a-z][a-z0-9_]*$'),
  unit TEXT NOT NULL,
  definition TEXT NOT NULL,
  required_dimensions TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS public.scientific_runs (
  id TEXT PRIMARY KEY,
  metadata JSONB NOT NULL CHECK (jsonb_typeof(metadata) = 'object'),
  imported_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.observations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  metric TEXT NOT NULL REFERENCES public.metric_definitions(metric),
  value DOUBLE PRECISION NOT NULL CHECK (
    value > '-Infinity'::double precision AND value < 'Infinity'::double precision
  ),
  dimensions JSONB NOT NULL CHECK (jsonb_typeof(dimensions) = 'object'),
  run_id TEXT NOT NULL REFERENCES public.scientific_runs(id),
  -- Identical scientific conditions can be measured by multiple runs.
  -- Re-publishing the same observation within a run cannot create duplicates.
  UNIQUE (run_id, metric, dimensions)
);

CREATE INDEX IF NOT EXISTS observations_metric_idx ON public.observations(metric);
CREATE INDEX IF NOT EXISTS observations_dimensions_idx ON public.observations USING GIN (dimensions);
CREATE INDEX IF NOT EXISTS observations_sample_idx ON public.observations ((dimensions->>'sample'));
CREATE INDEX IF NOT EXISTS observations_metric_sample_id_idx
  ON public.observations (metric, (dimensions->>'sample'), id);
CREATE INDEX IF NOT EXISTS observations_metric_stage_ratio_idx
  ON public.observations (metric, (dimensions->>'stage'), (dimensions->>'requested_ratio'));
CREATE INDEX IF NOT EXISTS scientific_runs_protocol_idx
  ON public.scientific_runs ((metadata->>'protocol'));


-- Deliberately retain repetitions: the consumer chooses a selection policy.
CREATE OR REPLACE VIEW public.scientific_observations AS
SELECT o.id, o.metric, m.unit, o.value, o.dimensions, o.run_id,
       r.metadata AS provenance
FROM public.observations o
JOIN public.metric_definitions m ON m.metric = o.metric
JOIN public.scientific_runs r ON r.id = o.run_id;
