<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Pipedrive rule

Never change the Pipedrive account structure (fields, pipelines, stages, users) and never delete Pipedrive records without asking José first in the chat. Records may only be created through the app's approval flow. This applies to the test account now and to the real Traços Pipedrive later.

## Only the Gestor touches Pipedrive

The agent called **Gestor** (code in `lib/orchestrator.ts`; it was named Orchestrator until 2026-11-10) is the only one that reads or writes Pipedrive. `lib/pipedrive.ts` may be imported only by `lib/orchestrator.ts` and by `lib/approvals.ts` (the Gestor's approval queue). ESLint enforces it (`eslint.config.mjs`): run `npx eslint app components lib` before you finish.

Any other agent or screen hands its request to the Gestor with `gestorProposeCrmWrite` or `gestorSearchOrganizations` from `lib/orchestrator.ts`. A new agent (email, for example) does the same. Do not give another agent CRM tools and do not add a route that calls Pipedrive directly.

## Secrets

Never print, commit or paste the values in `.env.local`. Use `.env.example` for variable names.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, invoke the `skill` tool with `skill: "graphify"` before doing anything else.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
