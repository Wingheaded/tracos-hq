# Orchestrator & Specialist Agent Engine

> 64 nodes · cohesion 0.06

## Key Concepts

- **orchestrator.ts** (58 connections) — `lib/orchestrator.ts`
- **specialists.ts** (35 connections) — `lib/specialists.ts`
- **consultSpecialist()** (16 connections) — `lib/specialists.ts`
- **answerOrchestrator()** (15 connections) — `lib/orchestrator.ts`
- **runTool()** (13 connections) — `lib/orchestrator.ts`
- **crmGetClient()** (11 connections) — `lib/pipedrive.ts`
- **crmSearch()** (10 connections) — `lib/pipedrive.ts`
- **searchPriceItems()** (10 connections) — `lib/quotes.ts`
- **Orchestrator System Prompt (kit/prompts/orchestrator.md)** (9 connections) — `kit/prompts/orchestrator.md`
- **pipedriveGet()** (8 connections) — `lib/pipedrive.ts`
- **route.ts** (8 connections) — `app/api/approvals/test/route.ts`
- **proposeCasaMareVisit()** (7 connections) — `lib/approvals.ts`
- **systemPrompt()** (7 connections) — `lib/orchestrator.ts`
- **readCatalog()** (7 connections) — `lib/specialists.ts`
- **isTimeout()** (7 connections) — `lib/timeout.ts`
- **Product Specialist System Prompt Template (kit/prompts/specialist.md)** (7 connections) — `kit/prompts/specialist.md`
- **route.ts** (6 connections) — `app/api/crm-test/route.ts`
- **systemPrompt()** (6 connections) — `lib/specialists.ts`
- **POST()** (6 connections) — `app/api/approvals/test/route.ts`
- **productionNotFound()** (5 connections) — `lib/dev-only.ts`
- **prefersEnglish()** (5 connections) — `lib/locale.ts`
- **asList()** (5 connections) — `lib/pipedrive.ts`
- **GET()** (4 connections) — `app/api/crm-test/route.ts`
- **locale.ts** (4 connections) — `lib/locale.ts`
- **REPLY_LANGUAGE_RULE** (4 connections) — `lib/locale.ts`
- *... and 39 more nodes in this community*

## Relationships

- [[Pipedrive CRM & Approval Engine]] (30 shared connections)
- [[Chat Workspace UI & Messaging]] (23 shared connections)
- [[Quotes, Price Table & Schema]] (17 shared connections)
- [[Leads Discovery, Parsing & Storage]] (15 shared connections)
- [[Admin Approvals UI & Date Resolution]] (5 shared connections)
- [[André Workplace Catalog]] (2 shared connections)
- [[Daniel Lighting Catalog]] (2 shared connections)
- [[Inês Biophilia Catalog]] (2 shared connections)
- [[Maya Outdoor Brands & Prices]] (2 shared connections)
- [[Tomás Acoustics Catalog]] (2 shared connections)
- [[Hackathon Brief & Backup Leads Dataset]] (2 shared connections)

## Source Files

- `app/api/approvals/test/route.ts`
- `app/api/crm-test/route.ts`
- `kit/prompts-cursor/02-especialistas.txt`
- `kit/prompts-cursor/03-orquestrador.txt`
- `kit/prompts/orchestrator.md`
- `kit/prompts/specialist.md`
- `lib/approvals.ts`
- `lib/dates.ts`
- `lib/dev-only.ts`
- `lib/locale.ts`
- `lib/orchestrator.ts`
- `lib/pipedrive.ts`
- `lib/quotes.ts`
- `lib/specialists.ts`
- `lib/timeout.ts`

## Audit Trail

- EXTRACTED: 347 (99%)
- INFERRED: 5 (1%)
- AMBIGUOUS: 0 (0%)

---

*Part of the graphify knowledge wiki. See [[index]] to navigate.*