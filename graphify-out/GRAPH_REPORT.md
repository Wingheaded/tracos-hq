# Graph Report - tracos-hq  (2026-11-10)

## Corpus Check
- 81 files · ~139,132 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 648 nodes · 1371 edges · 40 communities (33 shown, 7 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 47 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0cdcf73c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 1|Community 1]]
- [[_COMMUNITY_Community 2|Community 2]]
- [[_COMMUNITY_Community 3|Community 3]]
- [[_COMMUNITY_Community 4|Community 4]]
- [[_COMMUNITY_Community 5|Community 5]]
- [[_COMMUNITY_Community 6|Community 6]]
- [[_COMMUNITY_Community 7|Community 7]]
- [[_COMMUNITY_Community 8|Community 8]]
- [[_COMMUNITY_Community 9|Community 9]]
- [[_COMMUNITY_Community 10|Community 10]]
- [[_COMMUNITY_Community 11|Community 11]]
- [[_COMMUNITY_Community 12|Community 12]]
- [[_COMMUNITY_Community 13|Community 13]]
- [[_COMMUNITY_Community 14|Community 14]]
- [[_COMMUNITY_Community 15|Community 15]]
- [[_COMMUNITY_Community 16|Community 16]]
- [[_COMMUNITY_Community 17|Community 17]]
- [[_COMMUNITY_Community 18|Community 18]]
- [[_COMMUNITY_Community 20|Community 20]]
- [[_COMMUNITY_Community 21|Community 21]]
- [[_COMMUNITY_Community 22|Community 22]]
- [[_COMMUNITY_Community 23|Community 23]]
- [[_COMMUNITY_Community 24|Community 24]]
- [[_COMMUNITY_Community 25|Community 25]]
- [[_COMMUNITY_Community 26|Community 26]]
- [[_COMMUNITY_Community 27|Community 27]]
- [[_COMMUNITY_Community 28|Community 28]]
- [[_COMMUNITY_Community 29|Community 29]]
- [[_COMMUNITY_Community 30|Community 30]]
- [[_COMMUNITY_Community 31|Community 31]]
- [[_COMMUNITY_Community 32|Community 32]]
- [[_COMMUNITY_Community 33|Community 33]]
- [[_COMMUNITY_Community 34|Community 34]]
- [[_COMMUNITY_Community 35|Community 35]]
- [[_COMMUNITY_Community 36|Community 36]]
- [[_COMMUNITY_Community 37|Community 37]]
- [[_COMMUNITY_Community 38|Community 38]]
- [[_COMMUNITY_Community 39|Community 39]]

## God Nodes (most connected - your core abstractions)
1. `db()` - 37 edges
2. `currentActor()` - 20 edges
3. `proposeCrmWrite()` - 20 edges
4. `createInPipedrive()` - 18 edges
5. `enterFirst()` - 17 edges
6. `consultSpecialist()` - 16 edges
7. `compilerOptions` - 16 edges
8. `answerOrchestrator()` - 15 edges
9. `ChatScreen()` - 14 edges
10. `isChannel()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `Rationale: Server-Side CRM Duplicate Prevention (Normalize company name, email, and domain before proposing leads to Pipedrive)` --rationale_for--> `proposeSelectedLeads()`  [INFERRED]
  README.md → lib/leads.ts
- `How to Add Catalogues & Price Tables (kit/COMO-ADICIONAR-CATALOGOS-E-PRECOS.md)` --references--> `listSegmentCatalogSummary()`  [INFERRED]
  kit/COMO-ADICIONAR-CATALOGOS-E-PRECOS.md → lib/quotes.ts
- `Rationale: Deterministic SQL Quotes vs Indicative Brand Ranges (Separate JSON product knowledge from audited SQL price_items so AI never invents quote totals)` --rationale_for--> `matchingPriceTableBlock()`  [INFERRED]
  kit/COMO-ADICIONAR-CATALOGOS-E-PRECOS.md → lib/specialists.ts
- `01-esqueleto-chat.txt (Cursor Step 1 Chat & SQLite Prompt)` --documents--> `SQL Table: messages`  [EXTRACTED]
  kit/prompts-cursor/01-esqueleto-chat.txt → supabase/schema.sql
- `07-leads.txt (Cursor Step 7 Leads Prompt)` --documents--> `SQL Table: leads`  [INFERRED]
  kit/prompts-cursor/07-leads.txt → supabase/schema.sql

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Five Segment Product Specialist System (Template + 5 Brand Catalogs + Specialist Engine)** — lib_specialists, lib_specialists_consultspecialist, lib_specialists_systemprompt, lib_specialists_readcatalog, prompts_specialist, catalog_daniel_lighting, catalog_tomas_acoustics, catalog_maya_outdoor, catalog_andre_corporate, catalog_ines_biophilia [EXTRACTED 1.00]
- **CRM Single-Door Governance & Human Approval Pipeline** — rationale_one_door_to_crm, rationale_human_approval_in_code, rationale_no_crm_duplicates, rationale_pipedrive_structure_protection, lib_orchestrator, lib_approvals, lib_approvals_proposecrmwrite, lib_approvals_decideapproval, lib_approvals_createinpipedrive, lib_pipedrive, lib_pipedrive_findcrmduplicate [EXTRACTED 1.00]
- **Dual-Source Product Recommendation & Deterministic SQL Quotation Architecture** — rationale_dual_source_pricing, doc_kit_catalogos_precos, prompts_orchestrator, lib_quotes, lib_quotes_searchpriceitems, lib_quotes_createquotedraft, lib_seed_prices, lib_seed_prices_seedpricesifneeded, lib_specialists_matchingpricetableblock, catalog_maya_outdoor [EXTRACTED 1.00]
- **Casa Maré End-to-End Demo Workflow (CRM Context + Daniel/Tomás/Maya + Approval to Pipedrive)** — concept_casa_mare_demo, lib_orchestrator_answerorchestrator, lib_pipedrive_crmsearch, lib_pipedrive_crmgetclient, lib_specialists_consultspecialist, catalog_daniel_lighting, catalog_tomas_acoustics, catalog_maya_outdoor, lib_approvals_proposecrmwrite [EXTRACTED 1.00]
- **Algarve Hotel Leads Discovery, Fallback & CRM Deduplication Flow** — prompts_leads, leads_backup_search_algarve_hotels, rationale_gdpr_public_leads, rationale_no_crm_duplicates, lib_leads, lib_leads_answerleads, lib_leads_searchweb, lib_leads_backupleads, lib_leads_proposeselectedleads, lib_pipedrive_findcrmduplicate [EXTRACTED 1.00]
- **Dual SQLite and PostgreSQL Database Backend Abstraction** — lib_db, lib_db_types_executor, lib_db_sqlite, lib_db_postgres, supabase_schema, scripts_copy_sqlite_to_postgres [EXTRACTED 1.00]
- **Quotes and Price Catalog Subsystem** — lib_quotes, lib_seed_prices, supabase_schema_price_items, supabase_schema_quotes, supabase_schema_quote_lines, prices_exterior_kettal_188_auditados, catalog_maya_outdoor [EXTRACTED 1.00]
- **Cursor Step-by-Step Build Prompts (Steps 0 to 8)** — prompt_cursor_00_ler_o_kit, prompt_cursor_01_esqueleto_chat, prompt_cursor_02_especialistas, prompt_cursor_03_orquestrador, prompt_cursor_04_ler_pipedrive, prompt_cursor_05_aprovacoes, prompt_cursor_06_financas, prompt_cursor_07_leads, prompt_cursor_08_proposta [EXTRACTED 1.00]
- **Orchestrator Multi-Round Tool Dispatch Loop (CRM, Specialists, Price Table, Quotes, Approvals)** — lib_orchestrator_answerorchestrator, lib_orchestrator_runtool, lib_pipedrive_crmsearch, lib_pipedrive_crmgetclient, lib_specialists_consultspecialist, lib_quotes_searchpriceitems, lib_quotes_createquotedraft, lib_approvals_proposecrmwrite, lib_dates_settleactivityduedate, lib_messages_insertagentmessage [EXTRACTED 1.00]
- **CRM Duplicate Detection, Human Approval Claiming, and Pipedrive Entity Creation Pipeline** — lib_leads_proposeselectedleads, lib_approvals_proposecrmwrite, lib_pipedrive_findcrmduplicate, lib_approvals_decideapproval, lib_approvals_completeclaim, lib_approvals_createinpipedrive, lib_pipedrive_createcrmnote, lib_pipedrive_createcrmactivity, lib_pipedrive_createcrmorganization, lib_pipedrive_createcrmperson, lib_pipedrive_createcrmlead, lib_lead_records_setleadstatus [EXTRACTED 1.00]
- **Specialist Prompt Assembly (Brand Catalog JSON + SQL Price Table Augmentation)** — lib_specialists_consultspecialist, lib_specialists_systemprompt, lib_specialists_readcatalog, lib_specialists_catalogforprompt, lib_specialists_matchingpricetableblock, lib_quotes_searchpriceitems, kit_prompts_specialist_md, catalog_daniel_lighting, catalog_tomas_acoustics, catalog_maya_outdoor, catalog_andre_corporate, catalog_ines_biophilia [EXTRACTED 1.00]
- **Session Cookie HMAC Authentication and Scrypt Password Verification Flow** — proxy_proxy, lib_actor_currentactor, lib_session_readsession, lib_session_signsession, lib_session_sign, lib_accounts_readlogin, lib_accounts_passwordmatches, lib_accounts_createaccounts, lib_passwords_hashpassword, lib_passwords_verifypassword [EXTRACTED 1.00]
- **ChatScreen Multi-Agent SSE Dispatch Pipeline** — components_chat_screen_chatscreen, components_chat_screen_readspecialiststream, messages_route_post, specialists_route_post, orchestrator_route_post, leads_route_post, lib_orchestrator_answerorchestrator, lib_specialists_answerspecialist, lib_leads_answerleads [EXTRACTED 1.00]
- **Human-Gated Pipedrive CRM Approval Flow** — components_chat_screen_chatscreen, components_lead_table_leadtable, id_quote_detail_quotedetail, components_approvals_screen_approvalsscreen, propose_route_post, approvals_route_get, approvals_route_post, id_route_post, lib_approvals_proposecrmwrite, lib_approvals_decideapproval [EXTRACTED 1.00]
- **Commercial Quote & Price Table Flow** — components_catalog_quotes_admin_catalogquotesadmin, id_page_quotedetailpage, id_quote_detail_quotedetail, quotes_route_get, quotes_route_post, id_route_get, id_route_patch, lib_quotes_listquotes, lib_quotes_addpriceitem, lib_quotes_getquotebyid, lib_quotes_updatequoteheader [EXTRACTED 1.00]

## Communities (40 total, 7 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (81): Agent & Pipedrive Rules (AGENTS.md), Traços HQ Project Overview & Architecture (README.md), APPROVAL_TYPES, ApprovalRecord, ApprovalStatus, ApprovalType, CrmMatch, CrmMatchKind (+73 more)

### Community 1 - "Community 1"
Cohesion: 0.19
Nodes (11): AuthorType, ContinuableAgent, LEAD_SEGMENT_LABEL, LEAD_STATUS_LABEL, LeadBoardSearch, leadStatus(), leadTable, LeadTableRow (+3 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (52): GET(), proposeCasaMareVisit(), upcomingThursday(), lisbonDateLine(), productionNotFound(), prefersEnglish(), REPLY_LANGUAGE_RULE, QuoteCardSummary (+44 more)

### Community 3 - "Community 3"
Cohesion: 0.07
Nodes (47): CatalogQuotesAdmin(), How to Add Catalogues & Price Tables (kit/COMO-ADICIONAR-CATALOGOS-E-PRECOS.md), QuoteDetailPage(), formatEur(), QuoteDetail(), GET(), PATCH(), SpecialistName (+39 more)

### Community 4 - "Community 4"
Cohesion: 0.14
Nodes (26): Home(), GET(), POST(), ChatScreen(), POST(), POST(), currentActor(), enterFirst() (+18 more)

### Community 5 - "Community 5"
Cohesion: 0.10
Nodes (33): AdminPage(), ApprovalsScreen(), detail(), headline(), STATUS_LABEL, textValue(), TYPE_LABEL, logout() (+25 more)

### Community 6 - "Community 6"
Cohesion: 0.17
Nodes (22): createAccounts(), hasAccounts(), passwordMatches(), readLogin(), readPasswordMap(), isUserName(), UserName, USERS (+14 more)

### Community 7 - "Community 7"
Cohesion: 0.11
Nodes (23): Backend, databaseUrl(), ensureReady(), globalForDb, asExecutor(), client(), connectionString(), executor() (+15 more)

### Community 8 - "Community 8"
Cohesion: 0.07
Nodes (28): dependencies, better-sqlite3, next, openai, postgres, react, react-dom, react-markdown (+20 more)

### Community 9 - "Community 9"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 10 - "Community 10"
Cohesion: 0.18
Nodes (10): agent, human_owner, name, segment, brands, comparison, first_question, price_policy (+2 more)

### Community 11 - "Community 11"
Cohesion: 0.33
Nodes (5): leads, note, query, researched_on, verified_on

### Community 12 - "Community 12"
Cohesion: 0.20
Nodes (9): agent, human_owner, name, segment, brands, comparison, price_policy, scope (+1 more)

### Community 13 - "Community 13"
Cohesion: 0.20
Nodes (9): agent, human_owner, name, segment, brands, comparison, price_policy, scope (+1 more)

### Community 14 - "Community 14"
Cohesion: 0.20
Nodes (9): agent, human_owner, name, segment, brands, comparison, price_policy, scope (+1 more)

### Community 15 - "Community 15"
Cohesion: 0.15
Nodes (12): agent, human_owner, name, segment, brands, comparison, price_policy, price_samples (+4 more)

### Community 16 - "Community 16"
Cohesion: 0.33
Nodes (4): aboreto, figtree, metadata, viewport

### Community 17 - "Community 17"
Cohesion: 0.21
Nodes (9): Casa Maré Flagship Demo Scenario (Lobby echo + rooftop bar multi-specialist consultation & CRM visit logging), Cursor Build Brief & MVP Specification (kit/BRIEF.md), Hackathon Step-by-Step Event Guide (kit/GUIA-EVENTO.md), Hackathon Kit Manifest & Data Provenance (kit/README.md), 5-Minute Hackathon Pitch Script (kit/pitch/pitch-5min.md), 00-ler-o-kit.txt (Cursor Step 0 Prompt), Rules, System prompt: Finance agent (+1 more)

### Community 18 - "Community 18"
Cohesion: 0.07
Nodes (27): 1.1 Criar a pasta do projeto, 1.2 Abrir no Cursor, 1.3 Primeiro prompt: ler o kit, sem construir nada, 1.4 Chaves, 3.1 Congelar o código (5 min), 3.2 Limpar e preparar os dados da demo (20 min), 3.3 Fazer a demo completa uma vez, a cronometrar (15 min), 3.4 Gravar o vídeo de segurança (20 min) (+19 more)

### Community 22 - "Community 22"
Cohesion: 0.20
Nodes (15): extractJsonObject(), attachSearchMessage(), saveSearch(), answerLeads(), backupLeads(), DUMMY_KEYS, instructions(), keyIsUsable() (+7 more)

### Community 23 - "Community 23"
Cohesion: 0.13
Nodes (11): AgentMarkdown(), components, ChatMessage, EMPTY_MESSAGES, LoadState, LeadTable(), SSE Agent Stream Protocol, AGENTS (+3 more)

### Community 24 - "Community 24"
Cohesion: 0.18
Nodes (13): ParsedLead, asStatus(), LeadRow, parseSegments(), patchMessageStatus(), readStoredLead(), setLeadStatus(), STATUSES (+5 more)

### Community 25 - "Community 25"
Cohesion: 0.20
Nodes (9): Agents (server side, `app/api/...`), BRIEF for Cursor: Traços HQ, Build order, Data model (SQLite), Files already prepared (folder `kit/`), Goal, Rules, Screens (+1 more)

### Community 26 - "Community 26"
Cohesion: 0.20
Nodes (9): Demo, Design rules, Repository map, Run it locally, Stack, The problem, Traços HQ, What it does (+1 more)

### Community 27 - "Community 27"
Cohesion: 0.36
Nodes (7): cleanContact(), httpUrl(), limitLeadSegments(), parseLeadDocument(), SECTORS, SEGMENT_CUES, SEGMENTS

### Community 28 - "Community 28"
Cohesion: 0.25
Nodes (7): 1. The problem [0:00 to 0:45], 2. The solution [0:45 to 1:30], 3. Live demo [1:30 to 3:30], 4. How it is built [3:30 to 4:00], 5. Impact and next steps [4:00 to 4:40], Likely jury questions, Traços HQ: 5-minute pitch (English)

### Community 29 - "Community 29"
Cohesion: 0.53
Nodes (5): isSpecialistName(), continuationAgent(), mentionedSpecialists(), answerSpecialist(), POST()

### Community 30 - "Community 30"
Cohesion: 0.40
Nodes (4): graphify, Pipedrive rule, Secrets, This is NOT the Next.js you know

### Community 31 - "Community 31"
Cohesion: 0.40
Nodes (4): De onde vieram os dados, Decisões fechadas a 2026-10-25, Kit para levar: hackathon SpaceXAI (26–27/10/2026), O que era para confirmar (histórico)

### Community 32 - "Community 32"
Cohesion: 0.40
Nodes (4): Rules (GDPR), System prompt: Leads agent, Task, Who Traços sells to

### Community 33 - "Community 33"
Cohesion: 0.40
Nodes (4): Hard rules, How you answer, System prompt: product specialist (template), Your knowledge

### Community 34 - "Community 34"
Cohesion: 0.50
Nodes (3): 1. Mapa de Pastas por Segmento e Comercial, 2. Como adicionar novos preços, Onde adicionar Catálogos e Tabelas de Preços na Traços HQ

## Knowledge Gaps
- **229 isolated node(s):** `PreToolUse`, `PreToolUse`, `figtree`, `aboreto`, `metadata` (+224 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `readCatalog()` connect `Community 2` to `Community 10`, `Community 12`, `Community 13`, `Community 14`, `Community 15`?**
  _High betweenness centrality (0.092) - this node is a cross-community bridge._
- **Why does `db()` connect `Community 0` to `Community 2`, `Community 3`, `Community 4`, `Community 5`, `Community 6`, `Community 7`, `Community 22`, `Community 24`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Why does `Cursor Build Brief & MVP Specification (kit/BRIEF.md)` connect `Community 17` to `Community 32`, `Community 33`, `Community 2`, `Community 11`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **What connects `PreToolUse`, `PreToolUse`, `figtree` to the rest of the system?**
  _230 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05581395348837209 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.055178652193577565 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.07456140350877193 - nodes in this community are weakly interconnected._