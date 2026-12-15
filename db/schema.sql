-- New baseline. Compatible with the existing Prisma-created table.
-- Safe to run again; never drops, truncates or overwrites existing data.
CREATE TABLE IF NOT EXISTS public."ResearchStudy" (
  id TEXT PRIMARY KEY,
  metadata JSONB NOT NULL,
  tables JSONB NOT NULL,
  "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
