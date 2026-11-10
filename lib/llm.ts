import "server-only";

import OpenAI from "openai";

/*
  Ponto único de ligação ao modelo. Nenhum outro ficheiro deve ler XAI_* ou
  escrever o endereço de um fornecedor.

  Para trocar de fornecedor muda-se só o .env.local:
    LLM_BASE_URL   endereço compatível com o formato OpenAI (chat/completions)
    LLM_API_KEY    chave desse fornecedor
    LLM_MODEL      modelo por omissão

  Cada papel pode ter o seu modelo, e também o seu fornecedor:
    LLM_MODEL_SPECIALIST / LLM_MODEL_ORCHESTRATOR / LLM_MODEL_LEADS
    LLM_BASE_URL_<PAPEL> / LLM_API_KEY_<PAPEL>

  Sem variáveis LLM_*, vale o que já existia: XAI_API_KEY, XAI_MODEL e a xAI.

  Atenção ao papel "leads": usa a API "responses" com a ferramenta web_search
  do fornecedor. Só funciona em fornecedores que a tenham (xAI, OpenAI). Ao
  mudar os outros papéis para um fornecedor sem ela, manter o Leads onde está
  com LLM_BASE_URL_LEADS e LLM_API_KEY_LEADS.
*/

export type LlmRole = "specialist" | "orchestrator" | "leads";

export type LlmConfig = {
  apiKey: string;
  baseURL: string;
  model: string;
};

const DEFAULT_BASE_URL = "https://api.x.ai/v1";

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
  "colar_aqui",
]);

function env(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

function keyIsUsable(key: string | null): key is string {
  return key !== null && !DUMMY_KEYS.has(key.toLowerCase());
}

/** Devolve null quando falta a chave ou o modelo. Quem chama usa a resposta de recurso. */
export function llmConfig(role: LlmRole): LlmConfig | null {
  const suffix = role.toUpperCase();
  const apiKey = env(`LLM_API_KEY_${suffix}`) ?? env("LLM_API_KEY") ?? env("XAI_API_KEY");
  const model = env(`LLM_MODEL_${suffix}`) ?? env("LLM_MODEL") ?? env("XAI_MODEL");
  const baseURL = (env(`LLM_BASE_URL_${suffix}`) ?? env("LLM_BASE_URL") ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  if (!keyIsUsable(apiKey) || !model) return null;
  return { apiKey, baseURL, model };
}

export function llmClient(role: LlmRole): { client: OpenAI; model: string } | null {
  const config = llmConfig(role);
  if (!config) return null;
  return { client: new OpenAI({ apiKey: config.apiKey, baseURL: config.baseURL }), model: config.model };
}

export function isInvalidKeyError(error: unknown) {
  if (error instanceof OpenAI.APIError && (error.status === 401 || error.status === 403)) return true;
  if (typeof error === "object" && error && "status" in error) {
    const status = Number((error as { status?: number }).status);
    if (status === 401 || status === 403) return true;
  }
  if (!(error instanceof Error)) return false;
  return /api key|unauthorized|authentication/i.test(error.message);
}
