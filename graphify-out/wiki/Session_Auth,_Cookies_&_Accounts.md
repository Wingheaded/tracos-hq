# Session Auth, Cookies & Accounts

> 31 nodes · cohesion 0.14

## Key Concepts

- **route.ts** (17 connections) — `app/api/session/route.ts`
- **accounts.ts** (16 connections) — `lib/accounts.ts`
- **session.ts** (14 connections) — `lib/session.ts`
- **readSession()** (10 connections) — `lib/session.ts`
- **POST()** (10 connections) — `app/api/session/route.ts`
- **isUserName()** (9 connections) — `lib/constants.ts`
- **signSession()** (7 connections) — `lib/session.ts`
- **page.tsx** (6 connections) — `app/login/page.tsx`
- **hasAccounts()** (5 connections) — `lib/accounts.ts`
- **passwordMatches()** (5 connections) — `lib/accounts.ts`
- **GET()** (5 connections) — `app/api/session/route.ts`
- **createAccounts()** (4 connections) — `lib/accounts.ts`
- **readLogin()** (4 connections) — `lib/accounts.ts`
- **sign()** (4 connections) — `lib/session.ts`
- **proxy.ts** (4 connections) — `proxy.ts`
- **signed()** (4 connections) — `app/api/session/route.ts`
- **readPasswordMap()** (3 connections) — `lib/accounts.ts`
- **USERS** (3 connections) — `lib/constants.ts`
- **bytesToBase64Url()** (3 connections) — `lib/session.ts`
- **secret()** (3 connections) — `lib/session.ts`
- **sessionCookie()** (3 connections) — `lib/session.ts`
- **LoginPage()** (3 connections) — `app/login/page.tsx`
- **hashPassword()** (2 connections) — `lib/passwords.ts`
- **verifyPassword()** (2 connections) — `lib/passwords.ts`
- **base64UrlToBytes()** (2 connections) — `lib/session.ts`
- *... and 6 more nodes in this community*

## Relationships

- [[Chat Workspace UI & Messaging]] (18 shared connections)
- [[Pipedrive CRM & Approval Engine]] (3 shared connections)
- [[Dual SQLite & Postgres Database Layer]] (2 shared connections)

## Source Files

- `app/api/session/route.ts`
- `app/login/page.tsx`
- `lib/accounts.ts`
- `lib/constants.ts`
- `lib/passwords.ts`
- `lib/session.ts`
- `proxy.ts`

## Audit Trail

- EXTRACTED: 151 (96%)
- INFERRED: 6 (4%)
- AMBIGUOUS: 0 (0%)

---

*Part of the graphify knowledge wiki. See [[index]] to navigate.*