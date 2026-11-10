import fs from "node:fs";
import path from "node:path";
import type { Executor } from "@/lib/db-types";

export async function seedPricesIfNeeded(database: Executor) {
  const countRow = await database.get<{ count: number }>(`SELECT COUNT(*) AS count FROM price_items`);
  if (Number(countRow?.count ?? 0) > 0) return;

  const now = new Date().toISOString();
  const seenKeys = new Set<string>();
  const insert = `INSERT INTO price_items (
      segment, specialist, brand, collection, sku, product_name,
      unit_price_eur, price_type, unit, mandatory_notes, source_file, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

  const tsvPath = path.join(process.cwd(), "kit", "prices", "exterior", "kettal-188-auditados.tsv");
  if (fs.existsSync(tsvPath)) {
    const lines = fs.readFileSync(tsvPath, "utf8").split(/\r?\n/);
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i]?.trim();
      if (!line) continue;
      const cols = line.split("\t");
      if (cols.length < 5) continue;
      const [productKey, family, productName, blockText, fromTotalRaw] = cols;
      const price = Number(fromTotalRaw);
      if (!family || !productName || !productKey || !Number.isFinite(price) || price <= 0) continue;
      const cleanNotes = (blockText ?? "")
        .replace(/^"|"$/g, "")
        .replace(/<br>/gi, "\n")
        .replace(/""/g, '"')
        .trim();
      seenKeys.add(`${family.toLowerCase()}::${productName.toLowerCase()}`);
      await database.run(insert, [
        "Outdoor furniture",
        "Maya",
        "Kettal",
        family.trim(),
        productKey.trim().toUpperCase().replace(/\s+/g, "-").slice(0, 32),
        `${family.trim()} — ${productName.trim()}`,
        price,
        "from_base",
        "un",
        cleanNotes,
        "kettal-188-auditados.tsv",
        now,
      ]);
    }
  }

  const mayaCatalogPath = path.join(process.cwd(), "kit", "catalog", "maya-outdoor.json");
  if (!fs.existsSync(mayaCatalogPath)) return;
  try {
    const maya = JSON.parse(fs.readFileSync(mayaCatalogPath, "utf8")) as {
      price_samples?: { items?: { brand?: string; collection?: string; product?: string; price_from_eur_ex_vat?: number }[] };
    };
    for (const item of maya.price_samples?.items ?? []) {
      const collection = (item.collection ?? "").trim();
      const product = (item.product ?? "").trim();
      const price = Number(item.price_from_eur_ex_vat);
      if (!collection || !product || !Number.isFinite(price) || price <= 0) continue;
      const key = `${collection.toLowerCase()}::${product.toLowerCase()}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      await database.run(insert, [
        "Outdoor furniture",
        "Maya",
        item.brand?.trim() || "Kettal",
        collection,
        `KETTAL-${collection.toUpperCase().replace(/\s+/g, "-")}`,
        `${collection} — ${product}`,
        price,
        "from_base",
        "un",
        "PVP indicativo desde (escalão base, s/ IVA). Confirmar acabamentos e almofadas obrigatórias.",
        "maya-outdoor.json",
        now,
      ]);
    }
  } catch {
    return;
  }
}
