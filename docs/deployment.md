# Deployment

Keep existing private Traefik/Authelia and PostgreSQL. Set DATABASE_URL and ALLOWED_USER securely. Never publish the app directly or commit secrets.

For a new database run `npm run db:init` once from an authorized checkout with access to PostgreSQL, or apply `db/schema.sql` using psql. Existing databases with public."ResearchStudy" require no changes. The app does not initialize or alter the database at startup.

```bash
docker compose --env-file .env -f infrastructure/compose.yml up -d --build --remove-orphans
```

Preserve old database tables, backups, result artifacts and source vault. Export old notes separately if needed; preserve the current weekly journal and bibliography (see README). External deployment automation must stop invoking Prisma commands. Verify authenticated and unauthenticated routes and the results page.

For local development DEV_AUTH_BYPASS=true is permitted; production ignores it.
