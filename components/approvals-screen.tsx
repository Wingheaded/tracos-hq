"use client";

import { CatalogQuotesAdmin } from "@/components/catalog-quotes-admin";
import { logout, useCurrentUser } from "@/components/current-user";
import { LeadsAdmin } from "@/components/leads-admin";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { ApprovalRecord } from "@/lib/approval";
import { formatApprovalDate } from "@/lib/dates";
import type { NoteOffer } from "@/lib/message";

function textValue(payload: Record<string, unknown>, key: string) {
  const value = payload[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

const TYPE_LABEL = { note: "nota", activity: "atividade", lead: "lead" } as const;
const STATUS_LABEL = {
  pending: "pendente",
  approving: "a escrever",
  approved: "aprovada",
  rejected: "rejeitada",
} as const;

function headline(approval: ApprovalRecord) {
  if (approval.type === "activity") return textValue(approval.payload, "subject") ?? "Atividade";
  if (approval.type === "lead") return textValue(approval.payload, "company") ?? textValue(approval.payload, "title") ?? "Lead";
  return textValue(approval.payload, "content") ?? "Nota";
}

function detail(approval: ApprovalRecord) {
  const parts: string[] = [];
  const due = textValue(approval.payload, "due_date");
  if (due) parts.push(formatApprovalDate(due));
  const city = textValue(approval.payload, "city");
  if (city) parts.push(city);
  const contact = textValue(approval.payload, "contact");
  if (contact) parts.push(contact);
  const website = textValue(approval.payload, "website");
  if (website) parts.push(website);
  if (typeof approval.payload.deal_id === "number") parts.push(`negócio ${approval.payload.deal_id}`);
  const pipedriveId = approval.payload.pipedrive_id;
  if (typeof pipedriveId === "number" || (typeof pipedriveId === "string" && pipedriveId.trim())) {
    parts.push(`Pipedrive #${pipedriveId}`);
  }
  if (approval.payload.crm_write === "skipped") parts.push("sem escrita no Pipedrive");
  return parts.join(" · ");
}

export function ApprovalsScreen({ allowTestApproval = false }: { allowTestApproval?: boolean }) {
  const actor = useCurrentUser();
  const [approvals, setApprovals] = useState<ApprovalRecord[] | null>(null);
  const [writesOn, setWritesOn] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [leadForm, setLeadForm] = useState({ company: "", city: "", contact: "", website: "" });
  const [duplicate, setDuplicate] = useState<{ message: string; messageId: number; noteOffer: NoteOffer } | null>(null);
  const [tab, setTab] = useState<"approvals" | "leads" | "catalog">("approvals");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/approvals", { signal: controller.signal })
      .then(async (response) => {
        const data = (await response.json()) as { approvals?: ApprovalRecord[]; pipedriveWrites?: boolean; error?: string };
        if (!response.ok) throw new Error(data.error ?? "Não foi possível carregar as aprovações.");
        setWritesOn(data.pipedriveWrites === true);
        setApprovals(data.approvals ?? []);
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "Não foi possível carregar as aprovações.");
        setApprovals([]);
      });
    return () => controller.abort();
  }, []);

  async function createTest() {
    setBusy("test");
    setError(null);
    try {
      const response = await fetch("/api/approvals/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ createdBy: actor }),
      });
      const data = (await response.json()) as { approval?: ApprovalRecord; error?: string };
      if (!response.ok || !data.approval) throw new Error(data.error ?? "Não foi possível criar a aprovação de teste.");
      setApprovals((current) => [data.approval!, ...(current ?? [])]);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Não foi possível criar a aprovação de teste.");
    } finally {
      setBusy(null);
    }
  }

  async function addLead(event: FormEvent) {
    event.preventDefault();
    const company = leadForm.company.trim();
    if (!company) return;
    setBusy("lead");
    setError(null);
    setDuplicate(null);
    try {
      const response = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "lead",
          payload: {
            company,
            city: leadForm.city.trim(),
            contact: leadForm.contact.trim(),
            website: leadForm.website.trim(),
          },
          reason: `Nova lead para ${company}.`,
          createdBy: actor,
          channel: "leads",
        }),
      });
      const data = (await response.json()) as {
        approval?: ApprovalRecord;
        duplicate?: { message: string; messageId: number; noteOffer: NoteOffer };
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "Não foi possível adicionar a lead.");
      if (data.duplicate) {
        setDuplicate(data.duplicate);
        return;
      }
      if (!data.approval) throw new Error("Não foi possível adicionar a lead.");
      setApprovals((current) => [data.approval!, ...(current ?? [])]);
      setLeadForm({ company: "", city: "", contact: "", website: "" });
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Não foi possível adicionar a lead.");
    } finally {
      setBusy(null);
    }
  }

  async function proposeOfferedNote() {
    if (!duplicate) return;
    setBusy("note");
    setError(null);
    try {
      const response = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "note",
          payload: {
            content: duplicate.noteOffer.content,
            org_id: duplicate.noteOffer.org_id,
            person_id: duplicate.noteOffer.person_id,
            lead_id: duplicate.noteOffer.lead_id,
          },
          reason: "Nota sobre um registo que já está no Pipedrive.",
          createdBy: actor,
          messageId: duplicate.messageId,
        }),
      });
      const data = (await response.json()) as { approval?: ApprovalRecord; error?: string };
      if (!response.ok || !data.approval) throw new Error(data.error ?? "Não foi possível propor a nota.");
      setApprovals((current) => [data.approval!, ...(current ?? [])]);
      setDuplicate({ ...duplicate, noteOffer: { ...duplicate.noteOffer, proposed: true } });
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Não foi possível propor a nota.");
    } finally {
      setBusy(null);
    }
  }

  async function decide(id: number, decision: "approve" | "reject") {
    setBusy(`${decision}-${id}`);
    setError(null);
    try {
      const response = await fetch(`/api/approvals/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, decidedBy: actor }),
      });
      const data = (await response.json()) as { approval?: ApprovalRecord; error?: string };
      if (!response.ok || !data.approval) throw new Error(data.error ?? "Não foi possível decidir a aprovação.");
      setApprovals((current) => (current ?? []).map((item) => (item.id === id ? data.approval! : item)));
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Não foi possível decidir a aprovação.");
      const response = await fetch("/api/approvals");
      if (response.ok) {
        const data = (await response.json()) as { approvals?: ApprovalRecord[]; pipedriveWrites?: boolean };
        setWritesOn(data.pipedriveWrites === true);
        setApprovals(data.approvals ?? []);
      }
    } finally {
      setBusy(null);
    }
  }

  const pending = (approvals ?? []).filter((item) => item.status === "pending" || item.status === "approving");
  const decided = (approvals ?? []).filter((item) => item.status === "approved" || item.status === "rejected");

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="border-b border-line bg-clay text-ink">
        <div className="mx-auto flex max-w-4xl flex-wrap items-end justify-between gap-4 px-4 py-5">
          <div>
            <Image src="/brand/logo.png" alt="Traços Interiores" width={1000} height={246} priority className="h-7 w-auto" />
            <p className="ti-eyebrow mt-2 text-ink/75">Administração</p>
          </div>
          <div className="flex items-center gap-4">
            <p className="text-sm text-ink/80">{actor ? `A falar como ${actor}` : "A entrar…"}</p>
            <button type="button" onClick={logout} className="text-sm text-ink underline-offset-2 hover:underline">
              Sair
            </button>
            <Link href="/" className="text-sm text-ink underline-offset-2 hover:underline">
              Conversa
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div role="tablist" aria-label="Administração" className="no-scrollbar flex gap-6 overflow-x-auto">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "approvals"}
              onClick={() => setTab("approvals")}
              className="ti-tab"
            >
              Aprovações
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "catalog"}
              onClick={() => setTab("catalog")}
              className="ti-tab"
            >
              Catálogos &amp; Orçamentos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "leads"}
              onClick={() => setTab("leads")}
              className="ti-tab"
            >
              Leads
            </button>
          </div>
        </div>

        {tab === "leads" ? <LeadsAdmin /> : null}
        {tab === "catalog" ? <CatalogQuotesAdmin /> : null}
        {tab === "approvals" ? (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">Notas, atividades e leads do CRM pendentes. Nada é escrito no Pipedrive até aprovares.</p>
              {allowTestApproval ? (
                <button
                  type="button"
                  onClick={() => void createTest()}
                  disabled={busy !== null}
                  className="ti-btn ti-btn--ghost disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
                >
                  {busy === "test" ? "A criar…" : "Criar aprovação de teste"}
                </button>
              ) : null}
            </div>
            {writesOn === false ? (
              <p className="mt-3 max-w-2xl text-sm leading-6 text-graphite">
                As escritas no Pipedrive estão desligadas. Aprovar guarda a decisão nesta aplicação e não cria notas, atividades nem leads no CRM.
              </p>
            ) : null}

            <form onSubmit={(event) => void addLead(event)} className="mt-6 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
              <h2 className="ti-eyebrow sm:col-span-2">Adicionar lead</h2>
              <label className="text-sm text-muted">
                Empresa
                <input
                  value={leadForm.company}
                  onChange={(event) => setLeadForm((current) => ({ ...current, company: event.target.value }))}
                  required
                  className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
                />
              </label>
              <label className="text-sm text-muted">
                Cidade
                <input
                  value={leadForm.city}
                  onChange={(event) => setLeadForm((current) => ({ ...current, city: event.target.value }))}
                  className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
                />
              </label>
              <label className="text-sm text-muted">
                Contacto
                <input
                  value={leadForm.contact}
                  onChange={(event) => setLeadForm((current) => ({ ...current, contact: event.target.value }))}
                  className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
                />
              </label>
              <label className="text-sm text-muted">
                Site
                <input
                  value={leadForm.website}
                  onChange={(event) => setLeadForm((current) => ({ ...current, website: event.target.value }))}
                  className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
                />
              </label>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={busy !== null}
                  className="ti-btn ti-btn--ghost disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
                >
                  {busy === "lead" ? "A adicionar…" : "Adicionar lead"}
                </button>
              </div>
            </form>

            {duplicate ? (
              <div className="mt-4">
                <p className="text-sm leading-6">{duplicate.message}</p>
                <p className="mt-1 text-sm text-muted">Também publicado em #leads.</p>
                {duplicate.noteOffer.proposed ? (
                  <p className="mt-2 text-sm text-muted">Nota proposta. Está à espera nas Aprovações.</p>
                ) : (
                  <button
                    type="button"
                    onClick={() => void proposeOfferedNote()}
                    disabled={busy !== null}
                    className="mt-2 ti-btn disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
                  >
                    {busy === "note" ? "A propor…" : "Propor uma nota"}
                  </button>
                )}
              </div>
            ) : null}

            {error ? <p className="mt-3 text-sm ti-alert" role="alert">{error}</p> : null}

            {approvals === null ? (
              <p className="mt-8 text-sm text-muted">A carregar aprovações…</p>
            ) : pending.length === 0 && decided.length === 0 ? (
              <p className="mt-8 max-w-md text-sm leading-6 text-muted">
                {allowTestApproval
                  ? "Ainda não há aprovações. Cria uma atividade de teste para o negócio da Casa Maré."
                  : "Ainda não há aprovações."}
              </p>
            ) : (
              <div className="mt-6 space-y-8">
                <ApprovalList title="Pendentes" items={pending} busy={busy} onDecide={decide} />
                <ApprovalList title="Decididas" items={decided} busy={busy} onDecide={decide} />
              </div>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
}

function ApprovalList({
  title,
  items,
  busy,
  onDecide,
}: {
  title: string;
  items: ApprovalRecord[];
  busy: string | null;
  onDecide: (id: number, decision: "approve" | "reject") => void;
}) {
  if (items.length === 0) return null;
  return (
    <section>
      <h2 className="ti-eyebrow">{title}</h2>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {items.map((approval) => {
          const meta = detail(approval);
          return (
            <li key={approval.id} className="py-4">
              <p className="text-xs text-muted">
                {TYPE_LABEL[approval.type]} · {STATUS_LABEL[approval.status]}
                {approval.created_by ? ` · ${approval.created_by}` : ""}
              </p>
              <p className="mt-1 text-[15px] leading-6">{headline(approval)}</p>
              {meta ? <p className="mt-1 text-sm text-muted">{meta}</p> : null}
              {approval.reason ? <p className="mt-1 text-sm leading-6 text-muted">{approval.reason}</p> : null}
              {approval.status === "pending" ? (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onDecide(approval.id, "approve")}
                    disabled={busy !== null}
                    className="ti-btn disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
                  >
                    {busy === `approve-${approval.id}` ? "A aprovar…" : "Aprovar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecide(approval.id, "reject")}
                    disabled={busy !== null}
                    className="ti-btn ti-btn--ghost disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
                  >
                    {busy === `reject-${approval.id}` ? "A rejeitar…" : "Rejeitar"}
                  </button>
                </div>
              ) : approval.status === "approving" ? (
                <p className="mt-2 text-xs text-muted">A escrever no Pipedrive…</p>
              ) : approval.decided_by ? (
                <p className="mt-2 text-xs text-muted">Decidida por {approval.decided_by}</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
