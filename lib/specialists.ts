import fs from "node:fs";
import path from "node:path";
import { isGestor, SPECIALISTS, type SpecialistName } from "@/lib/constants";
import type { Channel } from "@/lib/constants";
import { prefersEnglish, REPLY_LANGUAGE_RULE } from "@/lib/locale";
import { isInvalidKeyError, llmClient } from "@/lib/llm";
import { isTimeout } from "@/lib/timeout";
import { insertAgentMessage, recentMessages } from "@/lib/messages";
import type { Message } from "@/lib/message";
import { searchPriceItems } from "@/lib/quotes";
import { searchVertexCatalog } from "@/lib/vertex-search";

export const PRICE_PRESENTATION_RULE = `Prices:
indicative_price_range is the brand's indicative range. Present it as "gama indicativa da marca", never as the price of a specific product or collection. Audited database price_items are the primary source for quotes; if a specific price appears in an official PDF price table excerpt from Vertex AI Search below, you may cite it explicitly with the PDF filename and page number (noting it comes from the brand's PDF price list). If a product has no price in SQL price_items, price_samples, or the PDF excerpts below, do not invent a price or attach the brand range to it.`;

type Specialist = (typeof SPECIALISTS)[number];

function specialistByName(name: SpecialistName): Specialist {
  const specialist = SPECIALISTS.find((item) => item.name === name);
  if (!specialist) throw new Error("Unknown specialist.");
  return specialist;
}

function readCatalog(specialist: Specialist) {
  const filePath = path.join(process.cwd(), "kit", "catalog", specialist.catalogFile);
  return fs.readFileSync(filePath, "utf8");
}

function firstBrand(catalogJson: string) {
  const catalog = JSON.parse(catalogJson) as { brands?: { name?: string }[] };
  const brand = catalog.brands?.[0]?.name?.trim();
  if (!brand) throw new Error("Catalog has no brand.");
  return brand;
}

export function placeholderReply(brand: string, content = "") {
  if (prefersEnglish(content)) return `Placeholder. The first brand in my catalog is "${brand}".`;
  return `Resposta de recurso. A primeira marca do meu catálogo é "${brand}".`;
}

function catalogForPrompt(catalogJson: string) {
  try {
    const parsed = JSON.parse(catalogJson) as { brands?: Record<string, unknown>[] };
    if (!Array.isArray(parsed.brands)) return catalogJson;
    for (const brand of parsed.brands) {
      if (!brand || typeof brand !== "object" || !("indicative_price_range" in brand)) continue;
      brand.gama_indicativa_da_marca = brand.indicative_price_range;
      delete brand.indicative_price_range;
    }
    return JSON.stringify(parsed, null, 2);
  } catch {
    return catalogJson;
  }
}

async function matchingPriceTableBlock(specialist: Specialist, userQuestion: string): Promise<string> {
  try {
    const hits = await searchPriceItems({
      specialist: specialist.name,
      query: userQuestion,
      limit: 20,
    });
    const fallbackHits =
      hits.length > 0
        ? hits
        : await searchPriceItems({
            specialist: specialist.name,
            limit: 12,
          });
    if (fallbackHits.length === 0) return "";
    const simplified = fallbackHits.map((item) => ({
      price_item_id: item.id,
      brand: item.brand,
      collection: item.collection,
      sku: item.sku,
      product_name: item.product_name,
      unit_price_eur_ex_vat: item.unit_price_eur,
      price_type: item.price_type,
      unit: item.unit,
      notes: item.mandatory_notes,
    }));
    return `\n\n## Audited Price Table Matches (SQL price_items)\nUse these exact prices (EUR, ex VAT) when quoting or recommending specific items:\n\`\`\`json\n${JSON.stringify(simplified, null, 2)}\n\`\`\``;
  } catch {
    return "";
  }
}

async function matchingVertexPdfBlock(specialist: Specialist, userQuestion: string): Promise<string> {
  if (!userQuestion.trim()) return "";
  try {
    const chunks = await searchVertexCatalog({
      query: userQuestion,
      segment: specialist.folder,
      limit: 5,
    });
    if (chunks.length === 0) return "";
    const formatted = chunks
      .map((c, idx) => {
        const meta = [c.brand, c.docType, c.filename].filter(Boolean).join(" | ");
        const pages =
          c.pageStart != null
            ? c.pageEnd != null && c.pageEnd !== c.pageStart
              ? `p.${c.pageStart}-${c.pageEnd}`
              : `p.${c.pageStart}`
            : "";
        return `### Excerpt ${idx + 1}: ${meta}${pages ? ` (${pages})` : ""}\n${c.content}`;
      })
      .join("\n\n");
    return `\n\n## Official Brand PDFs (Vertex AI Search — ${specialist.segmentPt})\nUse these excerpts from official catalogs, price tables, and technical sheets when answering. Always cite the PDF filename and page when quoting specs or prices from here:\n\n${formatted}`;
  } catch {
    return "";
  }
}

async function systemPrompt(specialist: Specialist, catalogJson: string, userQuestion = "") {
  const templatePath = path.join(process.cwd(), "kit", "prompts", "specialist.md");
  const template = fs.readFileSync(templatePath, "utf8");
  const body = template
    .split(/\n---\n/)
    .slice(1)
    .join("\n---\n")
    .trim()
    .replaceAll("{{name}}", specialist.name)
    .replaceAll("{{segment}}", specialist.segment)
    .replaceAll("{{human_owner}}", specialist.humanOwner)
    .replaceAll("{{catalog_json}}", catalogForPrompt(catalogJson.trim()));
  const [priceBlock, pdfBlock] = await Promise.all([
    matchingPriceTableBlock(specialist, userQuestion),
    matchingVertexPdfBlock(specialist, userQuestion),
  ]);
  return `${body}${priceBlock}${pdfBlock}\n\n${PRICE_PRESENTATION_RULE}\n\n${REPLY_LANGUAGE_RULE}`;
}

async function emitText(text: string, onDelta: (text: string) => void) {
  const parts = text.split(/(\s+)/).filter((part) => part.length > 0);
  for (const part of parts) {
    onDelta(part);
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
}

async function specialistTranscript(channel: Channel, agent: SpecialistName, fallback: string, threadId?: number) {
  const transcript: { role: "user" | "assistant"; content: string }[] = [];
  for (const message of await recentMessages(channel, 12, threadId)) {
    const text = message.content.trim();
    if (!text) continue;
    if (message.author_type === "agent" && message.author === agent) {
      transcript.push({ role: "assistant", content: text });
      continue;
    }
    if (message.author_type === "human" || isGestor(message.author)) {
      transcript.push({ role: "user", content: `${message.author}: ${text}` });
    }
  }
  if (transcript.length === 0) transcript.push({ role: "user", content: fallback });
  return transcript;
}

export async function consultSpecialist(input: {
  agent: SpecialistName;
  content: string;
  channel?: Channel;
  threadId?: number;
  onDelta?: (text: string) => void;
}): Promise<string> {
  const specialist = specialistByName(input.agent);
  const onDelta = input.onDelta ?? (() => {});
  const catalog = readCatalog(specialist);
  const fallback = placeholderReply(firstBrand(catalog), input.content);
  const llm = llmClient("specialist");

  let answer = "";
  if (!llm) {
    answer = fallback;
    await emitText(answer, onDelta);
  } else {
    try {
      const stream = await llm.client.chat.completions.create(
        {
          model: llm.model,
          stream: true,
          messages: [
            { role: "system", content: await systemPrompt(specialist, catalog, input.content) },
            ...(input.channel
              ? await specialistTranscript(input.channel, input.agent, input.content, input.threadId)
              : [{ role: "user" as const, content: input.content }]),
          ],
        },
        { signal: AbortSignal.timeout(60_000) },
      );
      for await (const chunk of stream) {
        const text = chunk.choices[0]?.delta?.content ?? "";
        if (!text) continue;
        answer += text;
        onDelta(text);
      }
      if (!answer.trim()) {
        answer = fallback;
        await emitText(answer, onDelta);
      }
    } catch (error) {
      if (isTimeout(error)) throw new Error("O especialista demorou demasiado. Tenta outra vez.");
      if (answer.length > 0 || !isInvalidKeyError(error)) throw error;
      answer = fallback;
      await emitText(answer, onDelta);
    }
  }

  return answer.trim();
}

export async function answerSpecialist(input: {
  channel: Channel;
  agent: SpecialistName;
  content: string;
  threadId?: number;
  onDelta: (text: string) => void;
}): Promise<Message> {
  const content = await consultSpecialist({
    agent: input.agent,
    content: input.content,
    channel: input.channel,
    threadId: input.threadId,
    onDelta: input.onDelta,
  });
  return await insertAgentMessage({
    channel: input.channel,
    author: input.agent,
    content,
    threadId: input.threadId,
  });
}
