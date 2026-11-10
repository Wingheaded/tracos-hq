"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { SPECIALISTS, type SpecialistName } from "@/lib/constants";
import type { PriceItemRecord, QuoteRecord, SegmentCatalogSummary } from "@/lib/quotes";

function formatEur(value: number) {
  return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(value || 0);
}

export function CatalogQuotesAdmin() {
  const [segments, setSegments] = useState<SegmentCatalogSummary[] | null>(null);
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [prices, setPrices] = useState<PriceItemRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSpecialist, setSelectedSpecialist] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [newPrice, setNewPrice] = useState<{
    specialist: SpecialistName;
    brand: string;
    collection: string;
    sku: string;
    product_name: string;
    unit_price_eur: string;
    mandatory_notes: string;
  }>({
    specialist: "Maya",
    brand: "Kettal",
    collection: "",
    sku: "",
    product_name: "",
    unit_price_eur: "",
    mandatory_notes: "",
  });

  useEffect(() => {
    fetch("/api/quotes")
      .then(async (res) => {
        const data = (await res.json()) as {
          segments?: SegmentCatalogSummary[];
          quotes?: QuoteRecord[];
          samplePrices?: PriceItemRecord[];
          error?: string;
        };
        if (!res.ok) throw new Error(data.error ?? "Erro ao carregar catálogos e orçamentos.");
        setSegments(data.segments ?? []);
        setQuotes(data.quotes ?? []);
        setPrices(data.samplePrices ?? []);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Erro ao carregar dados.");
      })
      .finally(() => setLoading(false));
  }, []);

  async function runPriceSearch(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    try {
      const params = new URLSearchParams({ mode: "prices", q: searchQuery });
      if (selectedSpecialist) params.set("specialist", selectedSpecialist);
      const res = await fetch(`/api/quotes?${params.toString()}`);
      const data = (await res.json()) as { items?: PriceItemRecord[] };
      setPrices(data.items ?? []);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddPrice(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_price",
          ...newPrice,
          unit_price_eur: Number(newPrice.unit_price_eur),
        }),
      });
      const data = (await res.json()) as { item?: PriceItemRecord; error?: string };
      if (!res.ok || !data.item) throw new Error(data.error ?? "Erro ao adicionar preço.");
      setPrices((prev) => [data.item!, ...prev]);
      setNewPrice((prev) => ({ ...prev, collection: "", sku: "", product_name: "", unit_price_eur: "", mandatory_notes: "" }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Não foi possível guardar o preço.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="mt-6 text-sm text-muted">A carregar segmentos, marcas e tabelas de preços…</p>;
  }

  const totalBrands = (segments ?? []).reduce((acc, s) => acc + s.brands.length, 0);
  const totalPrices = (segments ?? []).reduce((acc, s) => acc + s.totalPriceItems, 0);

  return (
    <div className="mt-6 space-y-8">
      {error ? <p className="text-sm ti-alert" role="alert">{error}</p> : null}

      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-medium">
            5 Segmentos · {totalBrands} Marcas · {totalPrices} Preços Auditados na Base de Dados
          </h2>
          <p className="text-xs text-muted">
            Os agentes leem os ficheiros JSON em <code>kit/catalog/</code> e a tabela SQL <code>price_items</code>
          </p>
        </div>

        <div className="mt-3 space-y-4">
          {(segments ?? []).map((seg) => (
            <div key={seg.specialist} className="border border-line bg-surface p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 pb-2">
                <div>
                  <span className="font-medium text-ink">
                    {seg.segmentPt} (@{seg.specialist})
                  </span>
                  <span className="ml-2 text-xs text-muted">Comercial responsável: {seg.humanOwner}</span>
                </div>
                <div className="text-xs text-muted">
                  <span>Catálogo: <code>{seg.catalogFile}</code></span>
                  <span className="ml-3">PDFs: <code>{seg.sourcesFolder}</code></span>
                  <span className="ml-3">Preços: <code>{seg.pricesFolder}</code></span>
                </div>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {seg.brands.map((b) => (
                  <div key={b.name} className="flex items-start justify-between gap-2 border border-line/60 px-3 py-2 text-xs">
                    <div>
                      <p className="font-medium text-ink">
                        {b.name} {b.origin ? <span className="font-normal text-muted">({b.origin})</span> : null}
                      </p>
                      <p className="mt-0.5 text-muted">{b.positioning}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      {b.priceItemsCount > 0 ? (
                        <span className="inline-block bg-clay-light px-2 py-0.5 font-medium text-graphite">
                          {b.priceItemsCount} preços SQL
                        </span>
                      ) : (
                        <span className="inline-block bg-paper px-2 py-0.5 text-muted">
                          {b.collectionsCount > 0 ? `${b.collectionsCount} coleções` : "Perfil base"}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-line pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-medium">Orçamentos / Cotações Preparadas ({quotes.length})</h2>
          <p className="text-xs text-muted">
            Podes pedir no chat: &ldquo;@Orchestrator prepara orçamento para Casa Maré com 6 cadeiras Bitta e 2 sofás Riva&rdquo;
          </p>
        </div>

        {quotes.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            Ainda não há orçamentos gravados. Pede ao @Orchestrator no canal #clients para gerar uma cotação.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line bg-surface">
            {quotes.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {q.quote_number} · {q.client_name}
                  </p>
                  <p className="text-xs text-muted">
                    {q.lines.length} linha(s) · Criado por {q.created_by} · Subtotal s/ IVA: {formatEur(q.net_total_eur)} ·{" "}
                    <strong>Total c/ IVA: {formatEur(q.total_eur)}</strong>
                  </p>
                </div>
                <Link
                  href={`/quotes/${q.id}`}
                  className="ti-btn ti-btn--sm"
                >
                  Abrir / Exportar PDF
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="border-t border-line pt-6">
        <h2 className="text-base font-medium">Pesquisar e Adicionar Preços à Tabela (SQL)</h2>
        <form onSubmit={(e) => void runPriceSearch(e)} className="mt-3 flex flex-wrap gap-2">
          <select
            value={selectedSpecialist}
            onChange={(e) => setSelectedSpecialist(e.target.value)}
            className="border border-line bg-surface px-2.5 py-1.5 text-sm"
          >
            <option value="">Todos os segmentos</option>
            {SPECIALISTS.map((s) => (
              <option key={s.name} value={s.name}>
                {s.segmentPt} (@{s.name})
              </option>
            ))}
          </select>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Procurar coleção, artigo ou SKU (ex: Bitta, Cala, Tou)…"
            className="min-w-60 flex-1 border border-line bg-surface px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="ti-btn ti-btn--ghost"
          >
            Pesquisar
          </button>
        </form>

        <div className="mt-3 max-h-72 overflow-y-auto border border-line bg-surface">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 border-b border-line bg-paper text-muted">
              <tr>
                <th className="p-2">Especialista</th>
                <th className="p-2">Marca / Coleção</th>
                <th className="p-2">Artigo</th>
                <th className="p-2 text-right">PVP s/ IVA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {prices.map((p) => (
                <tr key={p.id}>
                  <td className="p-2 text-muted">@{p.specialist}</td>
                  <td className="p-2 font-medium">
                    {p.brand} {p.collection ? `· ${p.collection}` : ""}
                  </td>
                  <td className="p-2">
                    {p.product_name}
                    {p.sku ? <span className="ml-1 text-muted">({p.sku})</span> : null}
                  </td>
                  <td className="p-2 text-right font-medium">{formatEur(p.unit_price_eur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={(e) => void handleAddPrice(e)} className="mt-4 grid gap-3 border border-line bg-surface p-4 sm:grid-cols-3">
          <h3 className="text-sm font-medium sm:col-span-3">Adicionar novo preço de tabela</h3>
          <label className="text-xs text-muted">
            Segmento / Especialista
            <select
              value={newPrice.specialist}
              onChange={(e) => setNewPrice((c) => ({ ...c, specialist: e.target.value as SpecialistName }))}
              className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-sm text-ink"
            >
              {SPECIALISTS.map((s) => (
                <option key={s.name} value={s.name}>
                  @{s.name} ({s.segmentPt})
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted">
            Marca
            <input
              required
              value={newPrice.brand}
              onChange={(e) => setNewPrice((c) => ({ ...c, brand: e.target.value }))}
              placeholder="Ex: Vibia, ECOcero, Chameleon"
              className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-sm text-ink"
            />
          </label>
          <label className="text-xs text-muted">
            Coleção
            <input
              value={newPrice.collection}
              onChange={(e) => setNewPrice((c) => ({ ...c, collection: e.target.value }))}
              placeholder="Ex: Plusminus, Sharp"
              className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-sm text-ink"
            />
          </label>
          <label className="text-xs text-muted">
            Código / SKU
            <input
              value={newPrice.sku}
              onChange={(e) => setNewPrice((c) => ({ ...c, sku: e.target.value }))}
              placeholder="Ex: 11002.008"
              className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-sm text-ink"
            />
          </label>
          <label className="text-xs text-muted">
            Artigo e Dimensões
            <input
              required
              value={newPrice.product_name}
              onChange={(e) => setNewPrice((c) => ({ ...c, product_name: e.target.value }))}
              placeholder="Ex: Quadro Sharp 118x198 cm"
              className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-sm text-ink"
            />
          </label>
          <label className="text-xs text-muted">
            PVP Unitário s/ IVA (€)
            <input
              required
              type="number"
              step="0.01"
              min="1"
              value={newPrice.unit_price_eur}
              onChange={(e) => setNewPrice((c) => ({ ...c, unit_price_eur: e.target.value }))}
              placeholder="Ex: 495.00"
              className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-sm text-ink"
            />
          </label>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={busy}
              className="ti-btn disabled:opacity-50"
            >
              Guardar Preço na Tabela
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

