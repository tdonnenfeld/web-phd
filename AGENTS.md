# Keep the notebook simple

All written content is Markdown in src/content.
Numerical results use PostgreSQL and db/schema.sql only. No ORM, migration chain, automatic import, scheduler or notebook editing backend.
Use parameterized SQL, preserve authentication and existing data. Never drop historical tables automatically.
