# PhD research notebook

Private Markdown website at https://phd.les12.fr.

## Edit the notebook

All written content lives in `src/content/`: home, journal, literature, history, code, four study pages in experiments/ and exploratory notes. Edit Markdown directly and commit/redeploy. Put authorized small figures in public/figures and reference them with standard Markdown images. Do not commit raw data, binaries or private notes without reviewing repository access.

## First: export existing notes before deployment

From an authorized checkout connected to the existing PostgreSQL database:

```bash
npm install
npx prisma generate
npm run db:export-notes -- /tmp/phd-notes-export
```

The target directory must not exist. This read-only command writes journal.md, literature.md, journal-archive.md (weekly/monthly entries), and original-records.json. Review the export, back it up privately, then replace src/content/journal.md and src/content/literature.md with the reviewed Markdown. Existing database records are NOT deleted. Obsidian notes already exist as Markdown; copy the approved daily notes manually if wanted. There is no live Obsidian sync.

## Numerical results only

PostgreSQL remains the store for numerical study data. The website has a simple read-only /results page, linked from Home. It previews stored tables and provenance. Scientific text and figures are manually curated in the study Markdown.

```bash
npm run db:results -- list
npm run db:results -- show historical-tomo2d
npm run db:results -- add result.json
```

Example input:

```json
{
  "id": "sample2-pilot-2027-01-15",
  "metadata": {"sample": "sample_0002", "commit": "REPLACE_WITH_COMMIT", "note": "Illustrative example"},
  "tables": {"metrics": [{"ratio": 4, "nmse": 0.000001}]}
}
```

Replace illustrative values with actual results and provenance. The add command inserts one explicit JSON file; duplicate IDs fail. There is no filesystem discovery, background sync, write API, plot engine or job launcher. The reader uses ResearchStudy; older ExperimentRun and RunFile tables remain in the database and can be inspected with SQL. Preserve existing artifact storage.

## Development

```bash
npm install
cp .env.example .env
npx prisma generate
npm run dev
```

Markdown pages work without a database connection. Only /results requires PostgreSQL. See [deployment](docs/deployment.md). Historical schema and migrations remain intact; never use db push on production.
