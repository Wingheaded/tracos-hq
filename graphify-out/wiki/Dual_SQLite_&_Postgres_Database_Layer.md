# Dual SQLite & Postgres Database Layer

> 30 nodes · cohesion 0.11

## Key Concepts

- **db.ts** (15 connections) — `lib/db.ts`
- **db-sqlite.ts** (13 connections) — `lib/db-sqlite.ts`
- **db-postgres.ts** (12 connections) — `lib/db-postgres.ts`
- **Backend** (6 connections) — `lib/db.ts`
- **transaction()** (6 connections) — `lib/db.ts`
- **seedPricesIfNeeded()** (6 connections) — `lib/seed-prices.ts`
- **client()** (5 connections) — `lib/db-postgres.ts`
- **db-types.ts** (5 connections) — `lib/db-types.ts`
- **Executor** (5 connections) — `lib/db-types.ts`
- **seed-prices.ts** (5 connections) — `lib/seed-prices.ts`
- **ensureReady()** (4 connections) — `lib/db.ts`
- **file()** (4 connections) — `lib/db-sqlite.ts`
- **executor()** (3 connections) — `lib/db-postgres.ts`
- **executor()** (3 connections) — `lib/db-sqlite.ts`
- **transaction()** (3 connections) — `lib/db-sqlite.ts`
- **databaseUrl()** (2 connections) — `lib/db.ts`
- **asExecutor()** (2 connections) — `lib/db-postgres.ts`
- **connectionString()** (2 connections) — `lib/db-postgres.ts`
- **transaction()** (2 connections) — `lib/db-postgres.ts`
- **asExecutor()** (2 connections) — `lib/db-sqlite.ts`
- **enqueue()** (2 connections) — `lib/db-sqlite.ts`
- **01-esqueleto-chat.txt (Cursor Step 1 Chat & SQLite Prompt)** (2 connections) — `kit/prompts-cursor/01-esqueleto-chat.txt`
- **globalForDb** (1 connections) — `lib/db.ts`
- **globalForPg** (1 connections) — `lib/db-postgres.ts`
- **Sql** (1 connections) — `lib/db-postgres.ts`
- *... and 5 more nodes in this community*

## Relationships

- [[Quotes, Price Table & Schema]] (9 shared connections)
- [[Pipedrive CRM & Approval Engine]] (4 shared connections)
- [[Session Auth, Cookies & Accounts]] (2 shared connections)
- [[Leads Discovery, Parsing & Storage]] (2 shared connections)
- [[Chat Workspace UI & Messaging]] (1 shared connections)
- [[Maya Outdoor Brands & Prices]] (1 shared connections)

## Source Files

- `kit/prices/exterior/kettal-188-auditados.tsv`
- `kit/prompts-cursor/01-esqueleto-chat.txt`
- `lib/db-postgres.ts`
- `lib/db-sqlite.ts`
- `lib/db-types.ts`
- `lib/db.ts`
- `lib/seed-prices.ts`

## Audit Trail

- EXTRACTED: 111 (95%)
- INFERRED: 6 (5%)
- AMBIGUOUS: 0 (0%)

---

*Part of the graphify knowledge wiki. See [[index]] to navigate.*