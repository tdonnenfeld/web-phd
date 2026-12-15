# Deployment

Before switching to the Markdown-only site, export and review the existing journal and literature as described in README. Do not deploy placeholder pages in place of your notes. Preserve the PostgreSQL backup and existing result artifacts. Obsidian source notes are not deleted.

Keep the private Traefik/Authelia setup and existing PostgreSQL database. The application must not be directly host-published. Set DATABASE_URL and ALLOWED_USER securely in .env.

```bash
docker compose --env-file .env -f infrastructure/compose.yml up -d --build --remove-orphans
```

Quartz publication, live Obsidian reading and scientific import APIs are retired. If managed outside this repository, update the corresponding Ansible/deployment definitions and mounts. Do not delete the vault or artifact storage.

Verify authenticated and unauthenticated access, Markdown pages and the read-only results page. The production container includes the manual results and export scripts. Use a private working directory for exports. No database rows are removed by this change.

For local development set DEV_AUTH_BYPASS=true in .env. Production ignores that setting.
