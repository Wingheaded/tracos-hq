# Pipedrive CRM & Approval Engine

> 89 nodes · cohesion 0.05

## Key Concepts

- **approvals.ts** (71 connections) — `lib/approvals.ts`
- **pipedrive.ts** (45 connections) — `lib/pipedrive.ts`
- **db()** (37 connections) — `lib/db.ts`
- **proposeCrmWrite()** (20 connections) — `lib/approvals.ts`
- **createInPipedrive()** (18 connections) — `lib/approvals.ts`
- **route.ts** (17 connections) — `app/api/approvals/route.ts`
- **approval.ts** (14 connections) — `lib/approval.ts`
- **decideApproval()** (11 connections) — `lib/approvals.ts`
- **findCrmDuplicate()** (11 connections) — `lib/pipedrive.ts`
- **POST()** (10 connections) — `app/api/approvals/route.ts`
- **normalizePayload()** (10 connections) — `lib/approvals.ts`
- **completeClaim()** (9 connections) — `lib/approvals.ts`
- **pipedriveRequest()** (9 connections) — `lib/pipedrive.ts`
- **isApprovalType()** (7 connections) — `lib/approval.ts`
- **finishClaim()** (7 connections) — `lib/approvals.ts`
- **setLeadStatus()** (7 connections) — `lib/lead-records.ts`
- **createCrmOrganization()** (7 connections) — `lib/pipedrive.ts`
- **createCrmActivity()** (6 connections) — `lib/pipedrive.ts`
- **createCrmLead()** (6 connections) — `lib/pipedrive.ts`
- **createCrmNote()** (6 connections) — `lib/pipedrive.ts`
- **createCrmPerson()** (6 connections) — `lib/pipedrive.ts`
- **definedFields()** (6 connections) — `lib/pipedrive.ts`
- **Traços HQ Project Overview & Architecture (README.md)** (5 connections) — `README.md`
- **duplicateMessage()** (5 connections) — `lib/approval.ts`
- **collectEmails()** (5 connections) — `lib/approvals.ts`
- *... and 64 more nodes in this community*

## Relationships

- [[Orchestrator & Specialist Agent Engine]] (30 shared connections)
- [[Chat Workspace UI & Messaging]] (21 shared connections)
- [[Leads Discovery, Parsing & Storage]] (19 shared connections)
- [[Quotes, Price Table & Schema]] (10 shared connections)
- [[Admin Approvals UI & Date Resolution]] (8 shared connections)
- [[Dual SQLite & Postgres Database Layer]] (4 shared connections)
- [[Session Auth, Cookies & Accounts]] (3 shared connections)
- [[Demo Scenarios, Pitch & Event Guide]] (1 shared connections)

## Source Files

- `AGENTS.md`
- `README.md`
- `app/api/approvals/route.ts`
- `kit/prompts-cursor/04-ler-pipedrive.txt`
- `lib/approval.ts`
- `lib/approvals.ts`
- `lib/db.ts`
- `lib/lead-records.ts`
- `lib/messages.ts`
- `lib/pipedrive.ts`

## Audit Trail

- EXTRACTED: 514 (98%)
- INFERRED: 10 (2%)
- AMBIGUOUS: 0 (0%)

---

*Part of the graphify knowledge wiki. See [[index]] to navigate.*