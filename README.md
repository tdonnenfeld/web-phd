# PhD Research Hub

Private, self-hosted research journal and activity dashboard for a PhD in synchrotron tomography compression.

**Destination:** https://phd.les12.fr · **Authentication:** Authelia via Traefik

## Implemented

- Responsive Next.js dashboard and navigation.
- Journal with daily, ISO-weekly and monthly views: read-only Obsidian daily notes plus existing PostgreSQL journal entries and resource links.
- Research calendar with filters for journal/GitHub/Vikunja.
- GitHub read-only commits, PRs, issues and releases, selected via GITHUB_REPOS.
- Vikunja task reading, creation and completion for the `PhD` project, with show/hide completed and sorting controls.
- Editable Literature table: spreadsheet-style sorting, search, inline cells, CSV import/export, and PostgreSQL persistence.\n- Fixed scientific experiment catalogue, Git reports and database-backed results.
- In-app journal resource linking (Git commit SHA, Obsidian note, Vikunja task) and ResourceLink API.
- Quartz reverse-proxy route at /knowledge/, plus opt-in approved-vault build helper (requires a configured Quartz checkout).
- Docker Compose deployment and Authelia perimeter protection.

## Quick start

See [deployment guide](docs/deployment.md) and [architecture](docs/architecture.md).

For local development, copy .env.example to .env, set DATABASE_URL and DEV_AUTH_BYPASS=true, then:

```bash
npm install
npx prisma db push
npm run dev
```

For production, create dedicated PostgreSQL databases, configure .env and run:

```bash
docker compose --env-file .env -f infrastructure/compose.yml up -d --build
```

## Scope and limitations

This is an **MVP**, not a finished full integration suite. It needs credentials, live API verification, and production hardening. Quartz content is deliberately not automatically published to avoid exposing unintended Obsidian notes. The on-demand GitHub activity importer currently fetches at most one page per resource category; long-term history will require persistent backfill and pagination. Vikunja API requests should be validated against the version deployed on your host.

Do not commit credentials, scientific data, or proprietary ALBA datasets.

## Obsidian daily journal

The journal reads `YYYY-MM-DD.md` files recursively from the **PhD** Obsidian vault, including subfolders such as `Daily Notes/`. Markdown content and an optional YAML frontmatter `title:` appear as day entries in the Journal, calendar and homepage chronology. Frontmatter is stripped from the rendered body; files are read on demand rather than copied to PostgreSQL.

Set `OBSIDIAN_DAILY_DIR` to the vault directory **inside the web container**. On `palma`, the VPS Ansible Compose override mounts only `/opt/services/shared/obsidian/vaults/PhD` at `/mnt/obsidian-phd:ro` and sets `OBSIDIAN_DAILY_DIR=/mnt/obsidian-phd`. No other Obsidian vault is mounted in the app.

Obsidian entries are **read-only** in web-phd: edit them in Obsidian. The existing PostgreSQL journal remains available for earlier entries and new in-app notes; nothing is migrated, overwritten or deleted. If `OBSIDIAN_DAILY_DIR` is unset, the journal works as before. Daily files should be named exactly `YYYY-MM-DD.md` and must be within the mounted PhD vault. Dotfolders, `private/`, `templates/`, symlinks, and files over 200 KB are ignored.

Tasks default to hiding completed items and sorting by earliest due date. Sorting, including date descending, title, status, and newest-first, is client-side and does not change Vikunja data.

## Research pages

- `/experiments`: scientific definitions in `src/lib/experiment-catalogue.ts`.
- `/findings`: pinned Markdown reports from the same catalogue.
- `/results`: stored study tables, figures, CSV export and historical run comparison.
- Local result import is explicit. It does not create experiment definitions.

The web app is a reader of scientific evidence, not the experiment scheduler. Use phd-experiments and its scripts for execution. Existing runner APIs and database history remain for compatibility.

## Literature spreadsheet
Visit `/literature` and choose **Import CSV**. The supplied semicolon-delimited bibliography has six columns: `Paper;Authors;Year;Journal;Image type;Notes`. The importer preserves multiline notes verbatim, accepts UTF-8/BOM, skips empty rows and prevents duplicate imports by matching paper title, authors and year. Imported and edited records live in the private `phd_hub` PostgreSQL database. **The CSV content is intentionally not committed to the public GitHub repository.** Click a cell to edit, press Enter or blur to save, and use CSV export for a backup.

Back up the database before deploying the `LiteraturePaper` Prisma migration.

## Repository consolidation

Active repositories: `tomo-compression` (science), `phd-experiments` (execution), `web-phd` (hub). Keep legacy repositories and token read access for historical experiment provenance. Set production `GITHUB_REPOS=tdonnenfeld/web-phd,tdonnenfeld/tomo-compression,tdonnenfeld/phd-experiments` in deployment configuration. New Palma launches use the unified backend; historical legacy runs remain importable.
