import pg from "pg";
import {readFile} from "node:fs/promises";

if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL");
const db = new pg.Pool({connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000});
try {
  await db.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("Scientific observations schema ready");
} finally {
  await db.end();
}
