import fs from "node:fs";
import path from "node:path";
import OpenAI from "openai";
import { SPECIALISTS, type SpecialistName } from "@/lib/constants";
import type { Channel } from "@/lib/constants";
import { prefersEnglish, REPLY_LANGUAGE_RULE } from "@/lib/locale";
import { isTimeout } from "@/lib/timeout";
import { insertAgentMessage, recentMessages } from "@/lib/messages";
import type { Message } from "@/lib/message";
import { searchPriceItems } from "@/lib/quotes";

export const PRICE_PRESENTATION_RULE = `Prices:
indicative_price_range is the brand's indicative range. Present it as "gama indicativa da marca", never as the price of a specific product or collection. Only price_samples or audited database price_items are product prices. If a product has no price_sample or database price_item, do not attach the brand range to it.`;

const DUMMY_KEYS = new Set([
  "changeme",
  "change-me",
  "your-key",
  "your_key",
  "your-api-key",
  "todo",
  "xxx",
  "xai-xxx",
  "sk-xxx",
  "replace-me",
]);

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
  const priceBlock = await matchingPriceTableBlock(specialist, userQuestion);
  return `${body}${priceBlock}\n\n${PRICE_PRESENTATION_RULE}\n\n${REPLY_LANGUAGE_RULE}`;
}

function keyIsUsable(key: string | undefined): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  if (!trimmed) return false;
  return !DUMMY_KEYS.has(trimmed.toLowerCase());
}

function isInvalidKeyError(error: unknown) {
  if (error instanceof OpenAI.APIError && (error.status === 401 || error.status === 403)) return true;
  if (typeof error === "object" && error && "status" in error) {
    const status = Number((error as { status?: number }).status);
    if (status === 401 || status === 403) return true;
  }
  if (!(error instanceof Error)) return false;
  return /api key|unauthorized|authentication/i.test(error.message);
}

async function emitText(text: string, onDelta: (text: string) => void) {
  const parts = text.split(/(\s+)/).filter((part) => part.length > 0);
  for (const part of parts) {
    onDelta(part);
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
}

async function specialistTranscript(channel: Channel, agent: SpecialistName, fallback: string) {
  const transcript: { role: "user" | "assistant"; content: string }[] = [];
  for (const message of await recentMessages(channel)) {
    const text = message.content.trim();
    if (!text) continue;
    if (message.author_type === "agent" && message.author === agent) {
      transcript.push({ role: "assistant", content: text });
      continue;
    }
    if (message.author_type === "human" || message.author === "Orchestrator") {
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
  onDelta?: (text: string) => void;
}): Promise<string> {
  const specialist = specialistByName(input.agent);
  const onDelta = input.onDelta ?? (() => {});
  const catalog = readCatalog(specialist);
  const fallback = placeholderReply(firstBrand(catalog), input.content);
  const apiKey = process.env.XAI_API_KEY;
  const model = process.env.XAI_MODEL?.trim();

  let answer = "";
  if (!keyIsUsable(apiKey) || !model) {
    answer = fallback;
    await emitText(answer, onDelta);
  } else {
    try {
      const client = new OpenAI({ apiKey: apiKey.trim(), baseURL: "https://api.x.ai/v1" });
      const stream = await client.chat.completions.create(
        {
          model,
          stream: true,
          messages: [
            { role: "system", content: await systemPrompt(specialist, catalog, input.content) },
            ...(input.channel
              ? await specialistTranscript(input.channel, input.agent, input.content)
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
  onDelta: (text: string) => void;
}): Promise<Message> {
  const content = await consultSpecialist({
    agent: input.agent,
    content: input.content,
    channel: input.channel,
    onDelta: input.onDelta,
  });
  return await insertAgentMessage({
    channel: input.channel,
    author: input.agent,
    content,
  });
}
