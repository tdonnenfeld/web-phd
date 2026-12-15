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

One PostgreSQL table, defined in `db/schema.sql`. No ORM or migrations.

Set DATABASE_URL to an authorized PostgreSQL connection. Initialize once on a new database (safe to repeat, also compatible with the existing public.ResearchStudy table):

```bash
npm run db:init
npm run db:results -- list
npm run db:results -- show historical-tomo2d
npm run db:results -- add result.json
```

Example result.json (illustrative values, replace with actual data):

```json
{"id":"sample2-pilot","metadata":{"sample":"sample_0002","commit":"REPLACE_WITH_COMMIT"},"tables":{"metrics":[{"ratio":4,"nmse":0.000001}]}}
```

The read-only /results page previews tables. Duplicate IDs fail on insert. No automatic import, schema changes on startup, or job launcher.

## Existing data

The new baseline does not delete old tables, migration records or artifacts in the existing database. Back them up privately. If the old journal and literature have not been exported, run `npm run db:export-notes -- /tmp/phd-notes-export` against the old database if you need to recover additional historical notes; do not overwrite the current weekly journal or bibliography. The legacy export requires the original tables; it is unnecessary on a new database. Review notes before committing to Git. Historical migrations are available in Git history at commit 70a679c540c0e64901118a26744bf470f6730740.

See [deployment](docs/deployment.md).
