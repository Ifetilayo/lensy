import path from "node:path";
import fs from "node:fs";
import Database from "better-sqlite3";
import { SCHEMA_SQL, SCHEMA_VERSION } from "./schema.js";

const TERRAIN_DIR = ".terrain";
const DB_NAME = "store.db";

/**
 * Create or open the Terrain database for a project.
 * Creates .terrain/ directory if it doesn't exist, runs schema, enables WAL mode.
 *
 * If the existing database has a stale schema version, drops all tables and
 * recreates — scan data is fully regenerable so nothing is lost.
 */
export function createDatabase(projectRoot: string): Database.Database {
  const terrainDir = path.join(projectRoot, TERRAIN_DIR);
  if (!fs.existsSync(terrainDir)) {
    fs.mkdirSync(terrainDir, { recursive: true });
  }

  const dbPath = path.join(terrainDir, DB_NAME);
  const db = new Database(dbPath);

  // WAL mode for better concurrent read performance
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  // Check schema version — drop and recreate if stale
  const currentVersion = db.pragma("user_version", { simple: true }) as number;
  if (currentVersion < SCHEMA_VERSION) {
    // Drop all existing tables (order matters for foreign keys)
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
      .all() as { name: string }[];

    db.pragma("foreign_keys = OFF");
    for (const { name } of tables) {
      db.exec(`DROP TABLE IF EXISTS "${name}"`);
    }
    db.pragma("foreign_keys = ON");

    // Recreate with new schema
    db.exec(SCHEMA_SQL);
    db.pragma(`user_version = ${SCHEMA_VERSION}`);
  } else {
    // Schema is up to date — run CREATE IF NOT EXISTS (idempotent)
    db.exec(SCHEMA_SQL);
  }

  return db;
}

/**
 * Open an existing Terrain database (read-only, for the server).
 * Throws if the database doesn't exist.
 */
export function openDatabase(dbPath: string): Database.Database {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`Database not found: ${dbPath}`);
  }

  const db = new Database(dbPath, { readonly: true });
  db.pragma("foreign_keys = ON");

  return db;
}

/** Get the default database path for a project root. */
export function getDbPath(projectRoot: string): string {
  return path.join(projectRoot, TERRAIN_DIR, DB_NAME);
}
