import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import postgres from "postgres";

const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  console.error("Falta DATABASE_URL no .env.local.");
  process.exit(1);
}

const sqlitePath = path.join(process.cwd(), "data", "app.db");
if (!fs.existsSync(sqlitePath)) {
  console.error("Não encontrei data/app.db.");
  process.exit(1);
}

const sqlite = new Database(sqlitePath, { readonly: true });
const sql = postgres(databaseUrl, { prepare: false, max: 1, ssl: "require" });

const deleteOrder = ["quote_lines", "quotes", "leads", "searches", "messages", "approvals", "expenses", "price_items", "users"];
const insertOrder = ["users", "messages", "approvals", "expenses", "searches", "leads", "price_items", "quotes", "quote_lines"];

function columns(table) {
  return sqlite.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name);
}

try {
  const ready = await sql`SELECT to_regclass('public.users') AS name`;
  if (!ready[0]?.name) {
    console.error("As tabelas ainda não existem. Arranca a aplicação uma vez com DATABASE_URL e volta a correr este script.");
    process.exit(1);
  }
  for (const table of deleteOrder) {
    if (columns(table).length === 0) continue;
    await sql.unsafe(`DELETE FROM ${table}`);
  }
  for (const table of insertOrder) {
    const names = columns(table);
    if (names.length === 0) continue;
    const rows = sqlite.prepare(`SELECT * FROM ${table}`).all();
    if (rows.length === 0) continue;
    for (const row of rows) {
      const values = names.map((name) => row[name] ?? null);
      await sql.unsafe(
        `INSERT INTO ${table} (${names.join(", ")}) VALUES (${names.map((_, index) => `$${index + 1}`).join(", ")})`,
        values,
      );
    }
    if (names.includes("id")) {
      await sql.unsafe(
        `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1), true)`,
      );
    }
    console.log(`${table}: ${rows.length}`);
  }
} finally {
  sqlite.close();
  await sql.end();
}
