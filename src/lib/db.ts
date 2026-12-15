import {Pool} from "pg";

const globalDb = globalThis as typeof globalThis & {resultsPool?: Pool};
export const db = globalDb.resultsPool ?? new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
});
if (process.env.NODE_ENV !== "production") globalDb.resultsPool = db;
