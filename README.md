# PhD research notebook

Private research notebook at https://phd.les12.fr.

## Daily workflow

1. Write a dated note in the Journal or in your Obsidian PhD vault.
2. Run an experiment from phd-experiments, locally, on Palma or with Slurm.
3. Save its CSV measurements, figures and provenance in a result directory.
4. Copy the completed result directory to the Palma results mount if necessary.
5. Open Results and click Import local results.
6. Link the stored study ID in src/lib/experiment-catalogue.ts if it belongs to a main experiment.
7. Update the scientific findings Markdown in phd-experiments when conclusions change.

See [manual workflow](docs/manual-workflow.md) for examples. The website does not launch jobs, discover GitHub artifacts or create experiment definitions at runtime.

The retrospective weekly history is a single editable Markdown file: `research/history.md`, displayed at `/history`. Continue writing normal dated journal entries; the retrospective does not create duplicate database entries.

## Files to read

| File | Purpose |
|---|---|
| src/lib/experiment-catalogue.ts | Main scientific experiments and pinned reports |
| src/components/journal.tsx | Dated notes |
| src/components/study-explorer.tsx | Stored numerical results and figures |
| src/lib/study-import.ts | Explicit local result import |
| src/lib/projection-study-import.ts | Projection and historical result import |
| prisma/schema.prisma | Existing database records |

The five primary pages are Home, Experiments, Journal, Literature and Code. The Journal displays daily notes only; historical weekly and monthly database entries are retained. Results are stored in PostgreSQL; old runs are available in Results / Archived runs. Markdown findings remain in Git. Obsidian is read-only in the website. Results and historical datasets remain accessible by direct URL. The unused task/calendar integrations and journal resource-link editing have been removed; existing links and records are retained in PostgreSQL. Write new references as ordinary Markdown links.

## Run locally

Copy .env.example to .env and configure a development PostgreSQL database.
Use DEV_AUTH_BYPASS=true only for local development.

```bash
npm install
npx prisma migrate deploy
npm run dev
```

For production, see [deployment](docs/deployment.md). Keep Authelia, PostgreSQL and the configured storage mounts. Never commit credentials or raw scientific data.

## Storage

Back up PostgreSQL and PHD_ARTIFACTS_DIR. Preserve the completed result folders under PHD_RESULTS_DIR, including local previews. Existing ResearchExperiment, ExperimentRun, PalmaLaunch and dataset records remain in the database for provenance; they are not used to schedule work. Existing migration history is retained.

The PhD Obsidian vault is mounted read-only using OBSIDIAN_DAILY_DIR. Daily files must be named YYYY-MM-DD.md. Edit them in Obsidian, or create a separate entry in the web journal. Do not copy the same note into both.

The active repositories are tomo-compression (scientific implementation), phd-experiments (execution and findings), and web-phd (notebook). Keep older repositories for historical evidence.
