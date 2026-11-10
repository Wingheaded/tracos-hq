"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { QuoteRecord } from "@/lib/quotes";

function formatEur(value: number) {
  return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(value || 0);
}

export function QuoteDetail() {
  const params = useParams<{ id: string }>();
  const [quote, setQuote] = useState<QuoteRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [discountInput, setDiscountInput] = useState<string>("0");
  const [notesInput, setNotesInput] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [proposing, setProposing] = useState(false);
  const [proposedMsg, setProposedMsg] = useState<string | null>(null);

  useEffect(() => {
    const id = params?.id;
    if (!id) return;
    fetch(`/api/quotes/${id}`)
      .then(async (res) => {
        const data = (await res.json()) as { quote?: QuoteRecord; error?: string };
        if (!res.ok || !data.quote) throw new Error(data.error ?? "Orçamento não encontrado.");
        setQuote(data.quote);
        setDiscountInput(String(data.quote.discount_pct));
        setNotesInput(data.quote.notes ?? "");
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Erro ao carregar orçamento.");
      });
  }, [params?.id]);

  async function saveChanges(nextStatus?: "draft" | "approved" | "sent") {
    if (!quote) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/quotes/${quote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discountPct: Number(discountInput) || 0,
          notes: notesInput,
          status: nextStatus ?? quote.status,
        }),
      });
      const data = (await res.json()) as { quote?: QuoteRecord; error?: string };
      if (!res.ok || !data.quote) throw new Error(data.error ?? "Erro ao guardar alterações.");
      setQuote(data.quote);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro ao guardar.");
    } finally {
      setSaving(false);
    }
  }

  async function proposeToPipedrive() {
    if (!quote) return;
    setProposing(true);
    setProposedMsg(null);
    try {
      const summaryLines = quote.lines
        .map((l) => `- ${l.quantity}x ${l.brand} ${l.product_name}: ${formatEur(l.line_total_eur)}`)
        .join("\n");
      const noteText = `Cotação ${quote.quote_number} (${quote.client_name})\nTotal s/ IVA: ${formatEur(quote.net_total_eur)} | Total c/ IVA: ${formatEur(quote.total_eur)}\n${summaryLines}`;

      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "note",
          payload: {
            content: noteText,
            org_id: quote.pipedrive_org_id ?? 1,
          },
          reason: `Registar cotação ${quote.quote_number} para ${quote.client_name} no Pipedrive.`,
          createdBy: quote.created_by,
          channel: "clients",
        }),
      });
      if (!res.ok) throw new Error("Não foi possível enviar para a fila de aprovações.");
      setProposedMsg("Enviado para a fila de Aprovações do Pipedrive.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro ao propor no Pipedrive.");
    } finally {
      setProposing(false);
    }
  }

  if (error && !quote) {
    return (
      <div className="min-h-dvh bg-paper p-6 text-ink">
        <p className="text-sm ti-alert" role="alert">{error}</p>
        <Link href="/" className="mt-4 inline-block text-sm underline">
          Voltar ao chat
        </Link>
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="min-h-dvh bg-paper p-6 text-ink">
        <p className="text-sm text-muted">A carregar orçamento…</p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="border-b border-line bg-clay text-ink print:hidden">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <Image src="/brand/logo.png" alt="Traços Interiores" width={1000} height={246} priority className="h-7 w-auto" />
            <p className="ti-eyebrow mt-2 text-ink/75">Cotação / Proposta Comercial · {quote.quote_number}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Link href="/" className="text-ink underline-offset-2 hover:underline">
              Conversa
            </Link>
            <Link href="/admin" className="text-ink underline-offset-2 hover:underline">
              Administração
            </Link>
            <button
              type="button"
              onClick={() => window.print()}
              className="ti-btn"
            >
              Imprimir / Guardar PDF
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        <div className="border border-line bg-white p-6 print:border-0 print:p-0 print:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted">Proposta de Orçamento</p>
              <h1 className="font-display text-3xl text-ink">{quote.quote_number}</h1>
              <p className="mt-1 text-base font-medium">Cliente: {quote.client_name}</p>
              <p className="text-xs text-muted">
                Preparado por {quote.created_by} · {new Date(quote.created_at).toLocaleDateString("pt-PT")}
              </p>
            </div>
            <div className="text-right">
              <Image src="/brand/logo.png" alt="Traços Interiores" width={1000} height={246} className="mb-2 ml-auto h-8 w-auto" />
              <p className="text-xs text-muted">DECORERI — Comércio de Mobiliário, Lda.</p>
              <p className="text-xs text-muted">Lisboa · tracosinteriores.com</p>
              <span className="mt-2 inline-block border border-line px-2.5 py-0.5 text-xs uppercase">
                {quote.status === "approved" ? "Aprovado" : quote.status === "sent" ? "Enviado" : "Rascunho"}
              </span>
            </div>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase text-muted">
                  <th className="py-2 pr-3">Segmento / Especialista</th>
                  <th className="py-2 pr-3">Marca</th>
                  <th className="py-2 pr-3">Artigo / Referência</th>
                  <th className="py-2 pr-3 text-right">Qtd</th>
                  <th className="py-2 pr-3 text-right">PVP Unit. (s/ IVA)</th>
                  <th className="py-2 text-right">Total Linha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {quote.lines.map((line) => (
                  <tr key={line.id}>
                    <td className="py-3 pr-3 align-top text-xs text-muted">
                      {line.segment}
                      <br />
                      <span>({line.specialist})</span>
                    </td>
                    <td className="py-3 pr-3 align-top font-medium">{line.brand}</td>
                    <td className="py-3 pr-3 align-top">
                      <p className="font-medium">{line.product_name}</p>
                      {line.sku ? <p className="text-xs text-muted">Ref: {line.sku}</p> : null}
                      {line.notes ? <p className="mt-0.5 text-xs text-muted">{line.notes}</p> : null}
                    </td>
                    <td className="py-3 pr-3 align-top text-right">
                      {line.quantity} {line.unit}
                    </td>
                    <td className="py-3 pr-3 align-top text-right">{formatEur(line.unit_price_eur)}</td>
                    <td className="py-3 align-top text-right font-medium">{formatEur(line.line_total_eur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex flex-col items-end border-t border-line pt-4 text-sm">
            <div className="w-full max-w-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-muted">Subtotal (s/ IVA):</span>
                <span>{formatEur(quote.subtotal_eur)}</span>
              </div>
              {quote.discount_pct > 0 ? (
                <div className="flex justify-between text-graphite">
                  <span>Desconto comercial ({quote.discount_pct}%):</span>
                  <span>- {formatEur(quote.discount_eur)}</span>
                </div>
              ) : null}
              <div className="flex justify-between font-medium">
                <span>Total Líquido (s/ IVA):</span>
                <span>{formatEur(quote.net_total_eur)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>IVA ({quote.vat_pct}%):</span>
                <span>{formatEur(quote.vat_eur)}</span>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
                <span>Total c/ IVA:</span>
                <span>{formatEur(quote.total_eur)}</span>
              </div>
            </div>
          </div>

          {quote.notes ? (
            <div className="mt-6 border-t border-line pt-4 text-xs leading-5 text-muted">
              <p className="font-medium text-ink">Condições e Observações Técnicas:</p>
              <p className="mt-1 whitespace-pre-wrap">{quote.notes}</p>
            </div>
          ) : null}
        </div>

        <section className="mt-6 border border-line bg-surface p-4 print:hidden">
          <h2 className="text-sm font-medium">Ajustes do Comercial Humano (antes de enviar ou aprovar)</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <label className="text-xs text-muted">
              Desconto Comercial / Arquiteto (%)
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="mt-1 w-full border border-line bg-surface px-2.5 py-1.5 text-sm text-ink"
              />
            </label>
            <label className="text-xs text-muted sm:col-span-2">
              Notas / Prazo de entrega / Condições
              <input
                type="text"
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Ex: Prazo de entrega 5 a 6 semanas. Transporte não incluído."
                className="mt-1 w-full border border-line bg-surface px-2.5 py-1.5 text-sm text-ink"
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveChanges()}
              className="ti-btn ti-btn--ghost disabled:opacity-50"
            >
              {saving ? "A recalcular…" : "Recalcular Totais"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveChanges("approved")}
              className="ti-btn disabled:opacity-50"
            >
              Marcar Orçamento como Aprovado
            </button>
            <button
              type="button"
              disabled={proposing}
              onClick={() => void proposeToPipedrive()}
              className="ti-btn ti-btn--ghost disabled:opacity-50"
            >
              {proposing ? "A enviar…" : "Propor Registo no Pipedrive"}
            </button>
          </div>
          {proposedMsg ? <p className="mt-2 text-xs text-graphite">{proposedMsg}</p> : null}
          {error ? <p className="mt-2 text-xs ti-alert" role="alert">{error}</p> : null}
        </section>
      </main>
    </div>
  );
}

