import { currentActor, enterFirst } from "@/lib/actor";
import { isSpecialistName, type SpecialistName } from "@/lib/constants";
import {
  addPriceItem,
  createQuoteDraft,
  listQuotes,
  listSegmentCatalogSummary,
  searchPriceItems,
  type CreateQuoteLineInput,
} from "@/lib/quotes";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") ?? "all";

  if (mode === "prices") {
    const query = searchParams.get("q") ?? "";
    const brand = searchParams.get("brand") ?? undefined;
    const rawSpec = searchParams.get("specialist") ?? "";
    const specialist: SpecialistName | undefined = isSpecialistName(rawSpec) ? rawSpec : undefined;
    const items = await searchPriceItems({ query, brand, specialist, limit: 50 });
    return Response.json({ items });
  }

  const segments = await listSegmentCatalogSummary();
  const quotes = await listQuotes(30);
  const samplePrices = await searchPriceItems({ limit: 30 });
  return Response.json({ segments, quotes, samplePrices });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "O pedido não é JSON válido." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return Response.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const action = typeof record.action === "string" ? record.action : "create_quote";

  if (action === "add_price") {
    const rawSpec = typeof record.specialist === "string" ? record.specialist : "";
    if (!isSpecialistName(rawSpec)) {
      return Response.json({ error: "Especialista inválido." }, { status: 400 });
    }
    const brand = typeof record.brand === "string" ? record.brand.trim() : "";
    const productName = typeof record.product_name === "string" ? record.product_name.trim() : "";
    const unitPrice = Number(record.unit_price_eur);
    if (!brand || !productName || !Number.isFinite(unitPrice) || unitPrice <= 0) {
      return Response.json({ error: "Preenche marca, nome do produto e preço unitário positivo." }, { status: 400 });
    }
    try {
      const item = await addPriceItem({
        specialist: rawSpec,
        brand,
        collection: typeof record.collection === "string" ? record.collection : undefined,
        sku: typeof record.sku === "string" ? record.sku : undefined,
        product_name: productName,
        unit_price_eur: unitPrice,
        price_type: record.price_type === "exact" ? "exact" : "from_base",
        unit: typeof record.unit === "string" ? record.unit : "un",
        mandatory_notes: typeof record.mandatory_notes === "string" ? record.mandatory_notes : undefined,
      });
      return Response.json({ item });
    } catch (error: unknown) {
      return Response.json(
        { error: error instanceof Error ? error.message : "Não foi possível guardar o preço." },
        { status: 400 },
      );
    }
  }

  try {
    const actor = await currentActor();
    if (!actor) return enterFirst();
    const clientName = typeof record.clientName === "string" ? record.clientName : "Cliente";
    const createdBy = actor;
    const discountPct = Number(record.discountPct ?? 0) || 0;
    const notes = typeof record.notes === "string" ? record.notes : null;
    const rawLines = Array.isArray(record.lines) ? record.lines : [];
    const lines: CreateQuoteLineInput[] = rawLines
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => ({
        price_item_id: typeof item.price_item_id === "number" ? item.price_item_id : undefined,
        specialist: typeof item.specialist === "string" ? item.specialist : undefined,
        segment: typeof item.segment === "string" ? item.segment : undefined,
        brand: typeof item.brand === "string" ? item.brand : "Kettal",
        collection: typeof item.collection === "string" ? item.collection : undefined,
        sku: typeof item.sku === "string" ? item.sku : undefined,
        product_name: typeof item.product_name === "string" ? item.product_name : "Artigo",
        quantity: Number(item.quantity) || 1,
        unit_price_eur: Number(item.unit_price_eur) || 0,
        notes: typeof item.notes === "string" ? item.notes : undefined,
      }));

    const quote = await createQuoteDraft({
      clientName,
      createdBy,
      discountPct,
      notes,
      lines,
    });
    return Response.json({ quote });
  } catch (error: unknown) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Não foi possível criar o orçamento." },
      { status: 400 },
    );
  }
}

