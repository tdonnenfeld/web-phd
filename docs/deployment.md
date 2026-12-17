# Deployment

Keep existing private Traefik/Authelia and PostgreSQL. Set DATABASE_URL and ALLOWED_USER securely. Never publish the app directly or commit secrets.

For a new database run `npm run db:init` once from an authorized checkout with access to PostgreSQL, or apply `db/schema.sql` using psql. Run db:init again on existing databases to create the scientific tables. The app does not initialize or alter the database at startup.

```bash
docker compose --env-file .env -f infrastructure/compose.yml up -d --build --remove-orphans
```

Preserve old database tables, backups, result artifacts and source vault. Preserve the current Markdown journal and bibliography. External deployment automation should use db:init. Verify authenticated and unauthenticated routes and the Data page.

For local development DEV_AUTH_BYPASS=true is permitted; production ignores it.

## Machine publishing

Set RESULTS_WRITE_TOKEN in the private environment and use the same token on
the publishing machine. For local publishing, reach the private app port
through an SSH tunnel or the private Docker network. The included Compose configuration defines a separate exact-path POST router
without Authelia, with TLS and the application's bearer-token authentication.
Mirror this route in external Ansible deployment if it manages Compose.
Do not bypass Authelia for other routes. Without this router, the normal
public URL still requires Authelia. See scientific-observations.md.

## Private Draw.io schemas

Create a directory on Palma (default: `/opt/services/phd-data/schemas`) and copy the Draw.io files there. Ensure the container can read them. The included Compose file mounts that directory read-only at `/app/data/schemas`. If external Ansible automation manages Compose, mirror this mount and `SCHEMAS_DIRECTORY` there. Set `SCHEMAS_DIR` in the Compose environment to override the host path.

## Versioned journal assets

Commit approved figures and reports in `src/content/assets/`. The Docker image
already includes this directory as part of `src/content/`; no extra volume
is needed. Remove obsolete `ASSETS_DIRECTORY` and `/app/data/assets` mounts
from external deployment automation when convenient. Keep `/assets/*`
behind the same Authelia router as the journal. Do not mount the entire data
directory or expose assets on the machine-publishing router.

Use `![description](assets/figure.png)` in the Markdown journal. Only commit
assets approved for public release because GitHub is public.


## Private literature PDFs

Place PDFs not approved for public redistribution in `/opt/services/phd-data/papers/`
on Palma. The Compose file mounts that directory at `/app/data/papers` read-only
and sets `PAPERS_DIRECTORY`. Use `PAPERS_DIR` to override the host path. Ensure the
web container can read the directory but do not mount it into another publicly
accessible service. The host directory can be owned by root with mode 0700;
the supplied web container runs as root.

For local development the fallback is `data/papers/`, ignored by Git and
excluded from Docker builds. Add `- **PDF:** filename.pdf` to a matching paper
in `src/content/literature.md`. Approved, redistributable files can instead be
committed to `src/content/assets/papers/`. Private files take precedence at the
same authenticated `/assets/papers/filename.pdf` URL.
