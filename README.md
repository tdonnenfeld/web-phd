# PhD research notebook

Private Markdown website at https://phd.les12.fr.

## Edit and run locally

Edit any Markdown file in `src/content/`. For private images and PDFs, use the journal asset directory described below. Place only approved repository-public figures in `public/figures/`.

```bash
npm install
cp .env.example .env # only if you do not already have one
npm run dev
```

Open http://localhost:3000 (Experiments). Markdown pages need no database.

The weekly journal lives in `src/content/journal.md`. Add entries with headings like `## 2026-W52 · 21–27 December`. The sidebar groups weeks by their Monday's month, newest first; the newest entry is selected by default. Literature lives in `src/content/literature.md`: use `- **Status:** Read` or `- **Status:** Not read` under each paper heading. Missing status defaults to Not read. The sidebar groups read papers first.

## Journal assets

Put private figures in `data/assets/` locally (ignored by Git), or in
`/opt/services/phd-data/assets/` on Palma. Subdirectories are supported.
Reference them directly in `src/content/journal.md`:

```markdown
![Rate-distortion comparison](/assets/2026-W50/rate-distortion.png)
[Full report](/assets/2026-W50/report.pdf)
```

PNG, JPEG, WebP, GIF, AVIF and SVG display inline as images; PDFs are linkable.
Keep each file under 32 MiB. Use URL-encoded spaces (or filenames with hyphens).
Assets are served only through the authenticated site; no Git commit or image
rebuild is required when the mounted files change. Use `ASSETS_DIRECTORY` to
override the local asset directory, or `ASSETS_DIR` to override the Compose
host mount. The Markdown text itself is still versioned in Git.

## Schemas

The Schemas tab lists `.drawio` project files committed in `src/content/schemas/`. Add or edit the original Draw.io files there and commit them like the Markdown notebook. The existing Docker build includes `src/content/`, so deployments include the matching revision without a machine-specific mount. Changes appear locally on reload and in production after the new image is deployed. **This repository is public; commit only diagrams approved for public release.**

The embedded read-only Draw.io viewer is loaded from `viewer.diagrams.net` by default; the diagram is passed in the URL fragment. Set `DRAWIO_VIEWER_URL` to a trusted self-hosted viewer if required for confidential diagrams. The browser needs access to the configured viewer.

## Numerical results

Scientific observations are stored in PostgreSQL with extensible dimensions and
execution provenance. Initialize with `npm run db:init`. The Data tab (`/data`) opens the visualizer directly. The Data tab also includes the raw observations table and queries across executions. See [scientific observations](docs/scientific-observations.md)
for the publishing format, historical CSV importer and explicit reset procedure.

## Existing data

The schema does not delete old tables or artifacts. Keep private backups. Historical migration and export tools remain recoverable from Git history; they are not part of the active application.

See [deployment](docs/deployment.md).
