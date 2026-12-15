# PhD research notebook

Private notebook at https://phd.les12.fr.

## Edit content

All scientific pages are ordinary Markdown in `src/content/`.

- `home.md`: overview
- `experiments/S01.md`–`S04.md`: questions, methods, results and run instructions
- `history.md`: weekly retrospective
- `code.md`: repository links
- `notes/`: exploratory work

Add results directly to the relevant study Markdown. Put approved small figures in `public/figures/` and reference them with `![Caption](/figures/file.png)`. Never commit raw datasets, proprietary binaries or sensitive unpublished material without permission. Tables and code fences work. Commit and redeploy to publish.

Journal and literature remain editable through the website and stored in PostgreSQL. The Journal lists daily notes by month. Obsidian daily notes are read-only; the old Quartz publication service is no longer needed. There is no automatic scientific result import, plotting pipeline or GitHub report fetcher.

## Source layout

- `src/app/`: page routes, journal and literature UI/API, layout and one stylesheet.
- `src/components/markdown-page.tsx`: the shared Markdown renderer.
- `src/lib/`: database connection, dates, literature CSV validation and Obsidian reader.
- `src/content/`: editable Markdown.

## Development

```bash
npm install
cp .env.example .env
npx prisma migrate deploy
npm run dev
```

See [deployment](docs/deployment.md). Preserve Authelia and database backups. Historical scientific database tables and migration history remain unchanged, but their old UI/API is removed. Export or inspect them separately if needed; no historical rows or artifacts are deleted by this change.
