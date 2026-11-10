import "server-only";

import type { Executor } from "@/lib/db-types";
import { seedPricesIfNeeded } from "@/lib/seed-prices";

export type { Executor } from "@/lib/db-types";

type Backend = {
  executor: () => Promise<Executor>;
  transaction: <T>(fn: (db: Executor) => Promise<T>) => Promise<T>;
  migrate: () => Promise<void>;
};

const globalForDb = globalThis as unknown as { tracosDbReady?: Promise<void> };

function databaseUrl() {
  const url = process.env.DATABASE_URL?.trim();
  return url ? url : null;
}

async function backend(): Promise<Backend> {
  if (databaseUrl()) {
    const postgres = await import("@/lib/db-postgres");
    return postgres;
  }
  const sqlite = await import("@/lib/db-sqlite");
  return sqlite;
}

async function ensureReady() {
  if (!globalForDb.tracosDbReady) {
    globalForDb.tracosDbReady = (async () => {
      const store = await backend();
      await store.migrate();
      await store.transaction((tx) => seedPricesIfNeeded(tx));
    })().catch((error: unknown) => {
      globalForDb.tracosDbReady = undefined;
      throw error;
    });
  }
  await globalForDb.tracosDbReady;
}

export async function db(): Promise<Executor> {
  await ensureReady();
  const store = await backend();
  return store.executor();
}

export async function transaction<T>(fn: (db: Executor) => Promise<T>): Promise<T> {
  await ensureReady();
  const store = await backend();
  return store.transaction(fn);
}
