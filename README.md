# PhD research notebook

Private Markdown website at https://phd.les12.fr.

## Edit and run locally

Edit any Markdown file in `src/content/`. For journal images and PDFs approved for public release, use `src/content/assets/`.

```bash
npm install
cp .env.example .env # only if you do not already have one
npm run dev
```

Open http://localhost:3000 (Experiments). Markdown pages need no database.

The weekly journal lives in `src/content/journal.md`. Add entries with headings like `## 2026-W52 · 21–27 December`. The sidebar groups weeks by their Monday's month, newest first; the newest entry is selected by default. Literature lives in `src/content/literature.md`: use `- **Status:** Read` or `- **Status:** Not read` under each paper heading. Missing status defaults to Not read. The sidebar groups read papers first.

## Journal assets

Commit figures and reports in `src/content/assets/` (subdirectories are supported).
Reference them from `src/content/journal.md` with relative Markdown paths:

```markdown
![Rate-distortion comparison](assets/rd_comparison.png)
[Full report](assets/report.pdf)
```

These paths render in GitHub and resolve to `/assets/...` on the website. PNG,
JPEG, WebP, GIF, AVIF and SVG display inline; PDFs are linkable. Keep every file
under 32 MiB and use URL-encoded spaces or filenames without spaces.

The Docker image already copies `src/content/`, so assets are deployed with the
journal without a machine-specific mount. Changes in production require the
usual image rebuild and deployment. The GitHub repository is public; only commit
files approved for public release. The site itself still requires authentication.

## Literature PDFs

Add a PDF reference under the corresponding paper in `src/content/literature.md`:

```markdown
- **PDF:** paper-filename.pdf
```

Files approved for public release can be committed in `src/content/assets/papers/`.
For all other PDFs, put the file in `data/papers/` locally (ignored by Git), or
`/opt/services/phd-data/papers/` on Palma. The Compose mount is read-only;
set `PAPERS_DIR` to override the host directory. All PDFs are delivered through
the authenticated asset route. Use matching filenames without spaces and a
maximum size of 32 MiB.

Select a paper and switch on **Show PDF** to read it alongside the notes.
Switch it off to return to the bibliography, or open the PDF in a new tab.
Private files become available on page reload; they do not require a new image.

## Schemas

The Schemas tab lists `.drawio` files automatically. For local development, put files in `data/schemas/` (ignored by Git). On Palma, use `/opt/services/phd-data/schemas/`, or configure `SCHEMAS_DIR` for the Compose bind mount. Files stay outside the public Git repository. The mounted directory is read-only in the web container. New files appear on page reload without rebuilding.

The embedded read-only Draw.io viewer is loaded from `viewer.diagrams.net` by default; the diagram is passed in the URL fragment. Set `DRAWIO_VIEWER_URL` to a trusted self-hosted viewer if required for confidential diagrams. The browser needs access to the configured viewer.

## Numerical results

Scientific observations are stored in PostgreSQL with extensible dimensions and
execution provenance. Initialize with `npm run db:init`. The Data tab (`/data`) opens the visualizer directly. The Data tab also includes the raw observations table and queries across executions. See [scientific observations](docs/scientific-observations.md)
for the publishing format, historical CSV importer and explicit reset procedure.

## Existing data

The schema does not delete old tables or artifacts. Keep private backups. Historical migration and export tools remain recoverable from Git history; they are not part of the active application.

See [deployment](docs/deployment.md).

