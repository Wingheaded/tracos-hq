import "server-only";

import { USERS, isUserName, type UserName } from "@/lib/constants";
import { db, transaction } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/passwords";

export async function hasAccounts() {
  const database = await db();
  const row = await database.get<{ count: number }>(`SELECT COUNT(*) AS count FROM users`);
  return Number(row?.count ?? 0) > 0;
}

export async function createAccounts(passwords: Record<UserName, string>) {
  const rows = await Promise.all(
    USERS.map(async (name) => ({
      name,
      password_hash: await hashPassword(passwords[name]),
      created_at: new Date().toISOString(),
    })),
  );
  await transaction(async (database) => {
    const count = await database.get<{ count: number }>(`SELECT COUNT(*) AS count FROM users`);
    if (Number(count?.count ?? 0) > 0) throw new Error("As contas já existem.");
    for (const row of rows) {
      await database.run(`INSERT INTO users (name, password_hash, created_at) VALUES (?, ?, ?)`, [
        row.name,
        row.password_hash,
        row.created_at,
      ]);
    }
  });
}

export async function passwordMatches(name: UserName, password: string) {
  const database = await db();
  const row = await database.get<{ password_hash: string }>(`SELECT password_hash FROM users WHERE name = ?`, [name]);
  if (!row) return false;
  return verifyPassword(password, row.password_hash);
}

export function readPasswordMap(value: unknown): Record<UserName, string> | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const passwords = {} as Record<UserName, string>;
  for (const name of USERS) {
    const password = record[name];
    if (typeof password !== "string" || password.length < 8 || password.length > 200) return null;
    passwords[name] = password;
  }
  return passwords;
}

export function readLogin(value: unknown): { name: UserName; password: string } | null {
  if (!value || typeof value !== "object") return null;
  const record = value as { name?: unknown; password?: unknown };
  if (typeof record.name !== "string" || !isUserName(record.name)) return null;
  if (typeof record.password !== "string" || record.password.length === 0 || record.password.length > 200) return null;
  return { name: record.name, password: record.password };
}
