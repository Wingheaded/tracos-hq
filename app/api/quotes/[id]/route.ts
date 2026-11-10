import { getQuoteById, updateQuoteHeader } from "@/lib/quotes";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const quoteId = Number(id);
  const quote = await getQuoteById(quoteId);
  if (!quote) {
    return Response.json({ error: "Orçamento não encontrado." }, { status: 404 });
  }
  return Response.json({ quote });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const quoteId = Number(id);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }
  const record = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const discountPct = record.discountPct !== undefined ? Number(record.discountPct) : undefined;
  const status =
    record.status === "draft" || record.status === "approved" || record.status === "sent"
      ? record.status
      : undefined;
  const notes = typeof record.notes === "string" ? record.notes : undefined;

  const updated = await updateQuoteHeader(quoteId, { discountPct, status, notes });
  if (!updated) {
    return Response.json({ error: "Orçamento não encontrado." }, { status: 404 });
  }
  return Response.json({ quote: updated });
}

