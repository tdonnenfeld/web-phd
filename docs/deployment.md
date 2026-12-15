# Deployment

Keep existing private Traefik/Authelia and PostgreSQL. Set DATABASE_URL and ALLOWED_USER securely. Never publish the app directly or commit secrets.

For a new database run `npm run db:init` once from an authorized checkout with access to PostgreSQL, or apply `db/schema.sql` using psql. Run db:init again on existing databases to create the scientific tables. The app does not initialize or alter the database at startup.

```bash
docker compose --env-file .env -f infrastructure/compose.yml up -d --build --remove-orphans
```

Preserve old database tables, backups, result artifacts and source vault. Export old notes separately if needed; preserve the current weekly journal and bibliography (see README). External deployment automation must stop invoking Prisma commands. Verify authenticated and unauthenticated routes and the results page.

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
