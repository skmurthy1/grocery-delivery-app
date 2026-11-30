import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

const dbPath = process.env.DATABASE_URL ?? path.join(process.cwd(), "data", "mandi.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export type Db = BetterSQLite3Database<typeof schema>;

const globalForDb = globalThis as unknown as { __mandiDb?: { sqlite: Database.Database; db: Db } };

function connect(): { sqlite: Database.Database; db: Db } {
  if (globalForDb.__mandiDb) return globalForDb.__mandiDb;
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  globalForDb.__mandiDb = { sqlite, db };
  return globalForDb.__mandiDb;
}

/** One connection for the whole process. Opening it per request breaks WAL and wastes memory. */
export const db: Db = connect().db;
