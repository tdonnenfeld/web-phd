# Deployment

Use the existing private Traefik/Authelia setup and PostgreSQL database. The application must not be directly host-published.

Set DATABASE_URL and ALLOWED_USER in .env. Set OBSIDIAN_DAILY_DIR only when the approved PhD daily-note folder is mounted read-only. Do not mount the entire personal vault. Never commit secrets.

```bash
docker compose --env-file .env -f infrastructure/compose.yml up -d --build --remove-orphans
```

The Quartz publication service is retired. The read-only daily-note reader remains. Existing external Ansible/deployment definitions must also remove the old Quartz service if they manage it separately. Do not delete the source vault.

Back up PostgreSQL and existing scientific artifact storage before deployment. All historical schema and migrations remain intact. Do not use prisma db push on production. Verify authenticated and unauthenticated access, journal edits, literature edits and Markdown pages after deployment.

For local development set DEV_AUTH_BYPASS=true in .env. Production ignores that setting.
