import fs from "node:fs";
import path from "node:path";
import { SPECIALISTS, type SpecialistName } from "@/lib/constants";
import { db, transaction } from "@/lib/db";

export type PriceItemRecord = {
  id: number;
  segment: string;
  specialist: string;
  brand: string;
  collection: string | null;
  sku: string | null;
  product_name: string;
  unit_price_eur: number;
  price_type: "exact" | "from_base";
  unit: string;
  mandatory_notes: string | null;
  source_file: string | null;
  created_at: string;
};

export type QuoteLineRecord = {
  id: number;
  quote_id: number;
  segment: string;
  specialist: string;
  brand: string;
  collection: string | null;
  sku: string | null;
  product_name: string;
  quantity: number;
  unit: string;
  unit_price_eur: number;
  discount_pct: number;
  line_total_eur: number;
  notes: string | null;
};

export type QuoteRecord = {
  id: number;
  quote_number: string;
  client_name: string;
  pipedrive_org_id: number | null;
  pipedrive_deal_id: number | null;
  created_by: string;
  status: "draft" | "approved" | "sent";
  discount_pct: number;
  vat_pct: number;
  subtotal_eur: number;
  discount_eur: number;
  net_total_eur: number;
  vat_eur: number;
  total_eur: number;
  notes: string | null;
  created_at: string;
  lines: QuoteLineRecord[];
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function asPrice(row: PriceItemRecord): PriceItemRecord {
  return { ...row, id: Number(row.id), unit_price_eur: Number(row.unit_price_eur) };
}

export async function searchPriceItems(input: {
  specialist?: SpecialistName;
  brand?: string;
  query?: string;
  limit?: number;
}): Promise<PriceItemRecord[]> {
  const database = await db();
  const limit = Math.min(Math.max(input.limit ?? 15, 1), 100);
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (input.specialist) {
    clauses.push(`LOWER(specialist) = LOWER(?)`);
    params.push(input.specialist);
  }
  if (input.brand && input.brand.trim()) {
    clauses.push(`LOWER(brand) LIKE LOWER(?)`);
    params.push(`%${input.brand.trim()}%`);
  }

  const rawQuery = (input.query ?? "").trim();
  if (rawQuery) {
    const tokens = rawQuery
      .split(/\s+/)
      .map((token) => token.trim())
      .filter((token) => token.length >= 2)
      .slice(0, 5);
    for (const token of tokens) {
      clauses.push(
        `(LOWER(product_name) LIKE LOWER(?) OR LOWER(COALESCE(collection, '')) LIKE LOWER(?) OR LOWER(COALESCE(sku, '')) LIKE LOWER(?) OR LOWER(brand) LIKE LOWER(?))`,
      );
      const like = `%${token}%`;
      params.push(like, like, like, like);
    }
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  params.push(limit);
  const rows = await database.all<PriceItemRecord>(
    `SELECT id, segment, specialist, brand, collection, sku, product_name,
            unit_price_eur, price_type, unit, mandatory_notes, source_file, created_at
     FROM price_items
     ${whereSql}
     ORDER BY brand ASC, collection ASC, product_name ASC
     LIMIT ?`,
    params,
  );
  return rows.map(asPrice);
}

export type CreateQuoteLineInput = {
  price_item_id?: number;
  specialist?: string;
  segment?: string;
  brand: string;
  collection?: string;
  sku?: string;
  product_name: string;
  quantity: number;
  unit?: string;
  unit_price_eur: number;
  discount_pct?: number;
  notes?: string;
};

export async function createQuoteDraft(input: {
  clientName: string;
  pipedriveOrgId?: number | null;
  pipedriveDealId?: number | null;
  createdBy: string;
  discountPct?: number;
  vatPct?: number;
  notes?: string | null;
  lines: CreateQuoteLineInput[];
}): Promise<QuoteRecord> {
  const database = await db();
  const clientName = input.clientName.trim() || "Cliente por definir";
  const headerDiscountPct = Math.min(Math.max(Number(input.discountPct ?? 0) || 0, 0), 100);
  const vatPct = Math.min(Math.max(Number(input.vatPct ?? 23) || 23, 0), 100);

  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    throw new Error("O orçamento precisa de pelo menos uma linha de produto.");
  }

  const preparedLines: {
    segment: string;
    specialist: string;
    brand: string;
    collection: string | null;
    sku: string | null;
    product_name: string;
    quantity: number;
    unit: string;
    unit_price_eur: number;
    discount_pct: number;
    line_total_eur: number;
    notes: string | null;
  }[] = [];
  for (const raw of input.lines) {
    let unitPrice = Number(raw.unit_price_eur);
    let brand = (raw.brand ?? "").trim();
    let collection = raw.collection?.trim() || null;
    let sku = raw.sku?.trim() || null;
    let productName = (raw.product_name ?? "").trim();
    let specialist = raw.specialist?.trim() || "Maya";
    let segment = raw.segment?.trim() || "Outdoor furniture";
    let unit = raw.unit?.trim() || "un";
    let notes = raw.notes?.trim() || null;

    if (raw.price_item_id && Number.isInteger(raw.price_item_id) && raw.price_item_id > 0) {
      const found = await database.get<PriceItemRecord>(`SELECT * FROM price_items WHERE id = ?`, [raw.price_item_id]);
      if (found) {
        unitPrice = Number(found.unit_price_eur);
        brand = found.brand;
        collection = found.collection;
        sku = found.sku;
        productName = found.product_name;
        specialist = found.specialist;
        segment = found.segment;
        unit = found.unit;
        if (!notes && found.mandatory_notes) {
          notes = found.mandatory_notes.split("\n")[0] ?? null;
        }
      }
    }

    const quantity = Math.max(Number(raw.quantity) || 1, 1);
    const lineDiscountPct = Math.min(Math.max(Number(raw.discount_pct ?? 0) || 0, 0), 100);
    const safeUnitPrice = Number.isFinite(unitPrice) && unitPrice >= 0 ? round2(unitPrice) : 0;
    const lineTotal = round2(quantity * safeUnitPrice * (1 - lineDiscountPct / 100));

    preparedLines.push({
      segment,
      specialist,
      brand: brand || "Marca",
      collection,
      sku,
      product_name: productName || "Artigo",
      quantity,
      unit,
      unit_price_eur: safeUnitPrice,
      discount_pct: lineDiscountPct,
      line_total_eur: lineTotal,
      notes,
    });
  }

  const subtotalEur = round2(preparedLines.reduce((acc, l) => acc + l.line_total_eur, 0));
  const discountEur = round2(subtotalEur * (headerDiscountPct / 100));
  const netTotalEur = round2(subtotalEur - discountEur);
  const vatEur = round2(netTotalEur * (vatPct / 100));
  const totalEur = round2(netTotalEur + vatEur);

  const newId = await transaction(async (tx) => {
    const seqRow = await tx.get<{ next_id: number }>(`SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM quotes`);
    const year = new Date().getFullYear();
    const quoteNumber = `TI-${year}-${String(Number(seqRow?.next_id ?? 1)).padStart(3, "0")}`;
    const createdAt = new Date().toISOString();

    const inserted = await tx.run(
      `INSERT INTO quotes (
        quote_number, client_name, pipedrive_org_id, pipedrive_deal_id,
        created_by, status, discount_pct, vat_pct,
        subtotal_eur, discount_eur, net_total_eur, vat_eur, total_eur,
        notes, created_at
      ) VALUES (?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?)
      RETURNING id`,
      [
        quoteNumber,
        clientName,
        input.pipedriveOrgId ?? null,
        input.pipedriveDealId ?? null,
        input.createdBy,
        headerDiscountPct,
        vatPct,
        subtotalEur,
        discountEur,
        netTotalEur,
        vatEur,
        totalEur,
        input.notes?.trim() || null,
        createdAt,
      ],
    );

    for (const line of preparedLines) {
      await tx.run(
        `INSERT INTO quote_lines (
          quote_id, segment, specialist, brand, collection, sku,
          product_name, quantity, unit, unit_price_eur, discount_pct, line_total_eur, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          inserted.id,
          line.segment,
          line.specialist,
          line.brand,
          line.collection,
          line.sku,
          line.product_name,
          line.quantity,
          line.unit,
          line.unit_price_eur,
          line.discount_pct,
          line.line_total_eur,
          line.notes,
        ],
      );
    }

    return inserted.id;
  });

  const created = await getQuoteById(newId);
  if (!created) throw new Error("Não foi possível ler o orçamento acabado de criar.");
  return created;
}

function asQuoteHeader(header: Omit<QuoteRecord, "lines">): Omit<QuoteRecord, "lines"> {
  return {
    ...header,
    id: Number(header.id),
    pipedrive_org_id: header.pipedrive_org_id == null ? null : Number(header.pipedrive_org_id),
    pipedrive_deal_id: header.pipedrive_deal_id == null ? null : Number(header.pipedrive_deal_id),
    discount_pct: Number(header.discount_pct),
    vat_pct: Number(header.vat_pct),
    subtotal_eur: Number(header.subtotal_eur),
    discount_eur: Number(header.discount_eur),
    net_total_eur: Number(header.net_total_eur),
    vat_eur: Number(header.vat_eur),
    total_eur: Number(header.total_eur),
  };
}

function asQuoteLine(line: QuoteLineRecord): QuoteLineRecord {
  return {
    ...line,
    id: Number(line.id),
    quote_id: Number(line.quote_id),
    quantity: Number(line.quantity),
    unit_price_eur: Number(line.unit_price_eur),
    discount_pct: Number(line.discount_pct),
    line_total_eur: Number(line.line_total_eur),
  };
}

export async function getQuoteById(id: number): Promise<QuoteRecord | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const database = await db();
  const header = await database.get<Omit<QuoteRecord, "lines">>(`SELECT * FROM quotes WHERE id = ?`, [id]);
  if (!header) return null;
  const lines = await database.all<QuoteLineRecord>(`SELECT * FROM quote_lines WHERE quote_id = ? ORDER BY id ASC`, [id]);
  return { ...asQuoteHeader(header), lines: lines.map(asQuoteLine) };
}

export async function listQuotes(limit = 30): Promise<QuoteRecord[]> {
  const database = await db();
  const headers = await database.all<Omit<QuoteRecord, "lines">>(`SELECT * FROM quotes ORDER BY id DESC LIMIT ?`, [limit]);
  const quotes: QuoteRecord[] = [];
  for (const header of headers) {
    const lines = await database.all<QuoteLineRecord>(`SELECT * FROM quote_lines WHERE quote_id = ? ORDER BY id ASC`, [
      Number(header.id),
    ]);
    quotes.push({ ...asQuoteHeader(header), lines: lines.map(asQuoteLine) });
  }
  return quotes;
}

export async function updateQuoteHeader(
  id: number,
  input: { discountPct?: number; status?: "draft" | "approved" | "sent"; notes?: string },
): Promise<QuoteRecord | null> {
  const current = await getQuoteById(id);
  if (!current) return null;
  const database = await db();

  const discountPct =
    input.discountPct !== undefined
      ? Math.min(Math.max(Number(input.discountPct) || 0, 0), 100)
      : current.discount_pct;
  const status = input.status ?? current.status;
  const notes = input.notes !== undefined ? input.notes.trim() || null : current.notes;

  const subtotalEur = round2(current.lines.reduce((acc, l) => acc + l.line_total_eur, 0));
  const discountEur = round2(subtotalEur * (discountPct / 100));
  const netTotalEur = round2(subtotalEur - discountEur);
  const vatEur = round2(netTotalEur * (current.vat_pct / 100));
  const totalEur = round2(netTotalEur + vatEur);

  await database.run(
    `UPDATE quotes
     SET discount_pct = ?,
         status = ?,
         notes = ?,
         subtotal_eur = ?,
         discount_eur = ?,
         net_total_eur = ?,
         vat_eur = ?,
         total_eur = ?
     WHERE id = ?`,
    [discountPct, status, notes, subtotalEur, discountEur, netTotalEur, vatEur, totalEur, id],
  );

  return getQuoteById(id);
}

export async function addPriceItem(input: {
  specialist: SpecialistName;
  brand: string;
  collection?: string;
  sku?: string;
  product_name: string;
  unit_price_eur: number;
  price_type?: "exact" | "from_base";
  unit?: string;
  mandatory_notes?: string;
}): Promise<PriceItemRecord> {
  const database = await db();
  const spec = SPECIALISTS.find((s) => s.name === input.specialist) ?? SPECIALISTS[0];
  const price = round2(Number(input.unit_price_eur));
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error("O preço unitário tem de ser um número positivo.");
  }

  const inserted = await database.run(
    `INSERT INTO price_items (
      segment, specialist, brand, collection, sku, product_name,
      unit_price_eur, price_type, unit, mandatory_notes, source_file, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual-admin', ?)
    RETURNING id`,
    [
      spec.segment,
      spec.name,
      input.brand.trim(),
      input.collection?.trim() || null,
      input.sku?.trim() || null,
      input.product_name.trim(),
      price,
      input.price_type === "exact" ? "exact" : "from_base",
      input.unit?.trim() || "un",
      input.mandatory_notes?.trim() || null,
      new Date().toISOString(),
    ],
  );

  const saved = await database.get<PriceItemRecord>(`SELECT * FROM price_items WHERE id = ?`, [inserted.id]);
  if (!saved) throw new Error("Não foi possível guardar o preço.");
  return asPrice(saved);
}

export type SegmentCatalogSummary = {
  specialist: SpecialistName;
  segment: string;
  segmentPt: string;
  humanOwner: string;
  catalogFile: string;
  sourcesFolder: string;
  pricesFolder: string;
  brands: {
    name: string;
    origin: string;
    positioning: string;
    priceStatus: string;
    sourceCatalogue: string | null;
    collectionsCount: number;
    priceItemsCount: number;
  }[];
  totalPriceItems: number;
};

export async function listSegmentCatalogSummary(): Promise<SegmentCatalogSummary[]> {
  const database = await db();
  const countsByBrand = await database.all<{ brand_key: string; cnt: number }>(
    `SELECT LOWER(brand) AS brand_key, COUNT(*) AS cnt FROM price_items GROUP BY LOWER(brand)`,
  );
  const countMap = new Map(countsByBrand.map((row) => [row.brand_key, Number(row.cnt)]));

  return SPECIALISTS.map((spec) => {
    const filePath = path.join(process.cwd(), "kit", "catalog", spec.catalogFile);
    let rawBrands: Record<string, unknown>[] = [];
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as { brands?: Record<string, unknown>[] };
      rawBrands = Array.isArray(parsed.brands) ? parsed.brands : [];
    } catch {
      rawBrands = [];
    }

    const brands = rawBrands.map((b) => {
      const name = typeof b.name === "string" ? b.name : "Marca";
      const products = Array.isArray(b.products) ? b.products : [];
      const keyCollections = Array.isArray(b.key_collections) ? b.key_collections : [];
      const priceItemsCount = countMap.get(name.toLowerCase()) ?? 0;
      return {
        name,
        origin: typeof b.origin === "string" ? b.origin : "",
        positioning: typeof b.positioning === "string" ? b.positioning : "",
        priceStatus: typeof b.price_status === "string" ? b.price_status : "sob consulta",
        sourceCatalogue: typeof b.source_catalogue === "string" ? b.source_catalogue : null,
        collectionsCount: Math.max(products.length, keyCollections.length),
        priceItemsCount,
      };
    });

    const totalPriceItems = brands.reduce((acc, b) => acc + b.priceItemsCount, 0);

    return {
      specialist: spec.name,
      segment: spec.segment,
      segmentPt: spec.segmentPt,
      humanOwner: spec.humanOwner,
      catalogFile: `kit/catalog/${spec.catalogFile}`,
      sourcesFolder: `kit/catalog/sources/${spec.folder}/`,
      pricesFolder: `kit/prices/${spec.folder}/`,
      brands,
      totalPriceItems,
    };
  });
}

