import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type { Executor } from "@/lib/db-types";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  name TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL,
  author TEXT NOT NULL,
  author_type TEXT NOT NULL CHECK (author_type IN ('human', 'agent')),
  content TEXT NOT NULL,
  meta_json TEXT,
  created_at TEXT NOT NULL,
  thread_id INTEGER
);

CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  pipedrive_org_id INTEGER,
  created_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS approvals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  reason TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  created_by TEXT,
  decided_by TEXT,
  created_at TEXT NOT NULL,
  decided_at TEXT,
  claim_token TEXT
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  supplier_name TEXT,
  supplier_nif TEXT,
  invoice_number TEXT,
  issue_date TEXT,
  net_amount REAL,
  vat_amount REAL,
  total_amount REAL,
  category TEXT,
  file_path TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  search_id TEXT,
  company TEXT,
  website TEXT,
  city TEXT,
  sector TEXT,
  why_it_fits TEXT,
  segments TEXT,
  general_contact TEXT,
  source_url TEXT,
  status TEXT
);

CREATE TABLE IF NOT EXISTS searches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  query TEXT NOT NULL,
  created_by TEXT,
  created_at TEXT NOT NULL,
  fallback INTEGER NOT NULL DEFAULT 0,
  message_id INTEGER
);

CREATE TABLE IF NOT EXISTS price_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  segment TEXT NOT NULL,
  specialist TEXT NOT NULL,
  brand TEXT NOT NULL,
  collection TEXT,
  sku TEXT,
  product_name TEXT NOT NULL,
  unit_price_eur REAL NOT NULL,
  price_type TEXT NOT NULL DEFAULT 'from_base' CHECK (price_type IN ('exact', 'from_base')),
  unit TEXT NOT NULL DEFAULT 'un',
  mandatory_notes TEXT,
  source_file TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_number TEXT NOT NULL UNIQUE,
  client_name TEXT NOT NULL,
  pipedrive_org_id INTEGER,
  pipedrive_deal_id INTEGER,
  created_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'sent')),
  discount_pct REAL NOT NULL DEFAULT 0,
  vat_pct REAL NOT NULL DEFAULT 23,
  subtotal_eur REAL NOT NULL DEFAULT 0,
  discount_eur REAL NOT NULL DEFAULT 0,
  net_total_eur REAL NOT NULL DEFAULT 0,
  vat_eur REAL NOT NULL DEFAULT 0,
  total_eur REAL NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quote_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_id INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  segment TEXT NOT NULL,
  specialist TEXT NOT NULL,
  brand TEXT NOT NULL,
  collection TEXT,
  sku TEXT,
  product_name TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'un',
  unit_price_eur REAL NOT NULL,
  discount_pct REAL NOT NULL DEFAULT 0,
  line_total_eur REAL NOT NULL,
  notes TEXT
);
`;

type Sqlite = Database.Database;

const globalForSqlite = globalThis as unknown as { tracosSqlite?: Sqlite; tracosSqliteChain?: Promise<unknown> };

function file() {
  if (globalForSqlite.tracosSqlite) return globalForSqlite.tracosSqlite;
  // SQLITE_FILE aponta para outro ficheiro, para testar sem tocar em data/app.db.
  const custom = process.env.SQLITE_FILE?.trim();
  const target = custom ? path.resolve(custom) : path.join(process.cwd(), "data", "app.db");
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const database = new Database(target);
  database.pragma("journal_mode = WAL");
  globalForSqlite.tracosSqlite = database;
  return database;
}

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const previous = globalForSqlite.tracosSqliteChain ?? Promise.resolve();
  const run = previous.then(task, task);
  globalForSqlite.tracosSqliteChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function query<T>(database: Sqlite, text: string, params: unknown[]): T[] {
  const statement = database.prepare(text);
  if (/^\s*select\b/i.test(text) || /\breturning\b/i.test(text)) {
    return statement.all(...params) as T[];
  }
  const result = statement.run(...params);
  return [{ changes: result.changes, id: Number(result.lastInsertRowid) } as T];
}

function asExecutor(database: Sqlite, locked: boolean): Executor {
  const runQuery = <T>(text: string, params: unknown[]) => {
    const work = () => query<T>(database, text, params);
    return locked ? Promise.resolve(work()) : enqueue(async () => work());
  };
  return {
    async get<T>(text: string, params: unknown[] = []) {
      const rows = await runQuery<T>(text, params);
      return rows[0];
    },
    async all<T>(text: string, params: unknown[] = []) {
      return runQuery<T>(text, params);
    },
    async run(text: string, params: unknown[] = []) {
      const rows = await runQuery<{ changes?: number; id?: number }>(text, params);
      const first = rows[0];
      if (first && typeof first.changes === "number") {
        return { changes: first.changes, id: Number(first.id ?? 0) };
      }
      return { changes: rows.length, id: Number(first?.id ?? 0) };
    },
  };
}

export async function executor() {
  return asExecutor(file(), false);
}

export async function transaction<T>(fn: (db: Executor) => Promise<T>): Promise<T> {
  const database = file();
  return enqueue(async () => {
    database.exec("BEGIN IMMEDIATE");
    try {
      const value = await fn(asExecutor(database, true));
      database.exec("COMMIT");
      return value;
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  });
}

export async function migrate() {
  const database = file();
  database.exec(SCHEMA);
  const columns = database.prepare(`PRAGMA table_info(approvals)`).all() as { name: string }[];
  if (columns.length > 0 && !columns.some((column) => column.name === "claim_token")) {
    database.exec(`ALTER TABLE approvals ADD COLUMN claim_token TEXT`);
  }
  const messageColumns = database.prepare(`PRAGMA table_info(messages)`).all() as { name: string }[];
  if (messageColumns.length > 0 && !messageColumns.some((column) => column.name === "thread_id")) {
    database.exec(`ALTER TABLE messages ADD COLUMN thread_id INTEGER`);
  }
  database.exec(`CREATE INDEX IF NOT EXISTS messages_channel_id ON messages (channel, id)`);
}
