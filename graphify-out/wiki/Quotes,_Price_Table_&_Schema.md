# Quotes, Price Table & Schema

> 58 nodes · cohesion 0.07

## Key Concepts

- **quotes.ts** (30 connections) — `lib/quotes.ts`
- **copy-sqlite-to-postgres.mjs** (17 connections) — `scripts/copy-sqlite-to-postgres.mjs`
- **createQuoteDraft()** (12 connections) — `lib/quotes.ts`
- **migrate()** (11 connections) — `lib/db-postgres.ts`
- **migrate()** (11 connections) — `lib/db-sqlite.ts`
- **catalog-quotes-admin.tsx** (10 connections) — `components/catalog-quotes-admin.tsx`
- **getQuoteById()** (9 connections) — `lib/quotes.ts`
- **SQL Table: price_items** (9 connections) — `supabase/schema.sql`
- **SQL Table: quotes** (9 connections) — `supabase/schema.sql`
- **schema.sql (Supabase PostgreSQL DDL)** (8 connections) — `supabase/schema.sql`
- **SQL Table: quote_lines** (8 connections) — `supabase/schema.sql`
- **QuoteDetail()** (7 connections) — `app/quotes/[id]/quote-detail.tsx`
- **SpecialistName** (7 connections) — `lib/constants.ts`
- **addPriceItem()** (7 connections) — `lib/quotes.ts`
- **listQuotes()** (7 connections) — `lib/quotes.ts`
- **updateQuoteHeader()** (7 connections) — `lib/quotes.ts`
- **CatalogQuotesAdmin()** (6 connections) — `components/catalog-quotes-admin.tsx`
- **SPECIALISTS** (6 connections) — `lib/constants.ts`
- **listSegmentCatalogSummary()** (6 connections) — `lib/quotes.ts`
- **GET()** (6 connections) — `app/api/quotes/route.ts`
- **SQL Table: approvals** (6 connections) — `supabase/schema.sql`
- **SQL Table: expenses** (6 connections) — `supabase/schema.sql`
- **SQL Table: leads** (6 connections) — `supabase/schema.sql`
- **SQL Table: messages** (6 connections) — `supabase/schema.sql`
- **route.ts** (5 connections) — `app/api/quotes/[id]/route.ts`
- *... and 33 more nodes in this community*

## Relationships

- [[Chat Workspace UI & Messaging]] (18 shared connections)
- [[Orchestrator & Specialist Agent Engine]] (17 shared connections)
- [[Pipedrive CRM & Approval Engine]] (10 shared connections)
- [[Dual SQLite & Postgres Database Layer]] (9 shared connections)
- [[Leads Discovery, Parsing & Storage]] (4 shared connections)
- [[Admin Approvals UI & Date Resolution]] (3 shared connections)

## Source Files

- `app/api/quotes/[id]/route.ts`
- `app/api/quotes/route.ts`
- `app/quotes/[id]/page.tsx`
- `app/quotes/[id]/quote-detail.tsx`
- `components/catalog-quotes-admin.tsx`
- `kit/COMO-ADICIONAR-CATALOGOS-E-PRECOS.md`
- `kit/prompts-cursor/05-aprovacoes.txt`
- `kit/prompts-cursor/06-financas.txt`
- `kit/prompts-cursor/07-leads.txt`
- `kit/prompts-cursor/08-proposta.txt`
- `lib/constants.ts`
- `lib/db-postgres.ts`
- `lib/db-sqlite.ts`
- `lib/quotes.ts`
- `lib/specialists.ts`
- `scripts/copy-sqlite-to-postgres.mjs`
- `supabase/schema.sql`

## Audit Trail

- EXTRACTED: 270 (92%)
- INFERRED: 25 (8%)
- AMBIGUOUS: 0 (0%)

---

*Part of the graphify knowledge wiki. See [[index]] to navigate.*