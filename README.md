# PhD research notebook

Private Markdown website at https://phd.les12.fr.

## Edit and run locally

Edit any Markdown file in `src/content/`. Place approved small figures in `public/figures/`.

```bash
npm install
cp .env.example .env # only if you do not already have one
npm run dev
```

Open http://localhost:3000 (Experiments). Markdown pages need no database.

The weekly journal lives in `src/content/journal.md`. Add entries with headings like `## 2026-W52 · 21–27 December`. The sidebar groups weeks by their Monday's month, newest first; the newest entry is selected by default. Literature lives in `src/content/literature.md`: use `- **Status:** Read` or `- **Status:** Not read` under each paper heading. Missing status defaults to Not read. The sidebar groups read papers first.

## Numerical results

Scientific observations are stored in PostgreSQL with extensible dimensions and
execution provenance. Initialize with `npm run db:init`. The /results page
queries across executions. See [scientific observations](docs/scientific-observations.md)
for the publishing format, historical CSV importer and explicit reset procedure.

## Existing data

The new baseline does not delete old tables, migration records or artifacts in the existing database. Back them up privately. If the old journal and literature have not been exported, run `npm run db:export-notes -- /tmp/phd-notes-export` against the old database if you need to recover additional historical notes; do not overwrite the current weekly journal or bibliography. The legacy export requires the original tables; it is unnecessary on a new database. Review notes before committing to Git. Historical migrations are available in Git history at commit 70a679c540c0e64901118a26744bf470f6730740.

See [deployment](docs/deployment.md).
