import crypto from "node:crypto";
import fs from "node:fs";

export type VertexSearchChunk = {
  segment: string | null;
  brand: string | null;
  docType: string | null;
  title: string | null;
  filename: string | null;
  pageStart: number | null;
  pageEnd: number | null;
  content: string;
};

type ServiceAccountKey = {
  client_email: string;
  private_key: string;
  token_uri?: string;
};

type CachedToken = {
  accessToken: string;
  expiresAtMs: number;
};

let cachedToken: CachedToken | null = null;

function readServiceAccount(): ServiceAccountKey | null {
  const inline = process.env.VERTEX_SEARCH_CREDENTIALS_JSON?.trim();
  if (inline) {
    try {
      const decoded = inline.startsWith("{")
        ? inline
        : Buffer.from(inline, "base64").toString("utf8");
      const parsed = JSON.parse(decoded) as Partial<ServiceAccountKey>;
      if (parsed.client_email && parsed.private_key) {
        return {
          client_email: parsed.client_email,
          private_key: parsed.private_key,
          token_uri: parsed.token_uri || "https://oauth2.googleapis.com/token",
        };
      }
    } catch (err) {
      console.warn("[vertex-search] Failed to parse VERTEX_SEARCH_CREDENTIALS_JSON:", err);
      return null;
    }
  }

  const filePath = process.env.VERTEX_SEARCH_CREDENTIALS_FILE?.trim();
  if (filePath && fs.existsSync(filePath)) {
    try {
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<ServiceAccountKey>;
      if (parsed.client_email && parsed.private_key) {
        return {
          client_email: parsed.client_email,
          private_key: parsed.private_key,
          token_uri: parsed.token_uri || "https://oauth2.googleapis.com/token",
        };
      }
    } catch (err) {
      console.warn("[vertex-search] Failed to read VERTEX_SEARCH_CREDENTIALS_FILE:", err);
      return null;
    }
  }

  return null;
}

export function isVertexSearchConfigured(): boolean {
  return Boolean(
    process.env.VERTEX_SEARCH_PROJECT_ID?.trim() &&
      process.env.VERTEX_SEARCH_ENGINE_ID?.trim() &&
      readServiceAccount(),
  );
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getAccessToken(sa: ServiceAccountKey, timeoutMs: number): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAtMs - now > 60_000) {
    return cachedToken.accessToken;
  }

  const tokenUri = sa.token_uri || "https://oauth2.googleapis.com/token";
  const iat = Math.floor(now / 1000);
  const exp = iat + 3600;

  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/cloud-platform",
      aud: tokenUri,
      iat,
      exp,
    }),
  );

  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64Url(signer.sign(sa.private_key));
  const assertion = `${signingInput}.${signature}`;

  const response = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`OAuth token exchange failed (${response.status}): ${text.slice(0, 200)}`);
  }

  const data = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error("OAuth token response missing access_token");
  }

  cachedToken = {
    accessToken: data.access_token,
    expiresAtMs: now + (data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

type DiscoveryChunkResult = {
  chunk?: {
    content?: string;
    pageSpan?: { pageStart?: number; pageEnd?: number };
    documentMetadata?: {
      structData?: {
        segment?: string;
        brand?: string;
        doc_type?: string;
        title?: string;
        filename?: string;
      };
    };
  };
};

function parseChunks(results: DiscoveryChunkResult[] | undefined, maxCharsPerChunk: number): VertexSearchChunk[] {
  if (!Array.isArray(results)) return [];
  const out: VertexSearchChunk[] = [];
  for (const item of results) {
    const content = (item.chunk?.content ?? "").trim();
    if (!content) continue;
    const sd = item.chunk?.documentMetadata?.structData;
    const pageSpan = item.chunk?.pageSpan;
    out.push({
      segment: sd?.segment ?? null,
      brand: sd?.brand ?? null,
      docType: sd?.doc_type ?? null,
      title: sd?.title ?? null,
      filename: sd?.filename ?? null,
      pageStart: typeof pageSpan?.pageStart === "number" ? pageSpan.pageStart : null,
      pageEnd: typeof pageSpan?.pageEnd === "number" ? pageSpan.pageEnd : null,
      content: content.length > maxCharsPerChunk ? `${content.slice(0, maxCharsPerChunk)}…` : content,
    });
  }
  return out;
}

export async function searchVertexCatalog(input: {
  query: string;
  segment?: string;
  limit?: number;
  timeoutMs?: number;
  maxCharsPerChunk?: number;
}): Promise<VertexSearchChunk[]> {
  const query = input.query.trim();
  if (!query) return [];

  const projectId = process.env.VERTEX_SEARCH_PROJECT_ID?.trim();
  const engineId = process.env.VERTEX_SEARCH_ENGINE_ID?.trim();
  const location = process.env.VERTEX_SEARCH_LOCATION?.trim() || "global";
  const sa = readServiceAccount();
  if (!projectId || !engineId || !sa) return [];

  const limit = Math.min(Math.max(input.limit ?? 5, 1), 10);
  const timeoutMs = input.timeoutMs ?? 4500;
  const maxCharsPerChunk = input.maxCharsPerChunk ?? 1200;

  try {
    const accessToken = await getAccessToken(sa, timeoutMs);
    const endpoint = `https://discoveryengine.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/locations/${encodeURIComponent(location)}/collections/default_collection/engines/${encodeURIComponent(engineId)}/servingConfigs/default_search:search`;

    const runQuery = async (useSegmentFilter: boolean) => {
      const body: Record<string, unknown> = {
        query,
        pageSize: useSegmentFilter ? limit : Math.min(limit * 2, 10),
        contentSearchSpec: {
          searchResultMode: "CHUNKS",
          chunkSpec: { numPreviousChunks: 0, numNextChunks: 0 },
        },
      };
      if (useSegmentFilter && input.segment) {
        body.filter = `segment: ANY("${input.segment.replaceAll('"', "")}")`;
      }

      return fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "X-Goog-User-Project": projectId,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    };

    const tryFiltered = Boolean(input.segment);
    let res = await runQuery(tryFiltered);
    let usedServerFilter = tryFiltered;

    if (tryFiltered && res.status === 400) {
      const errText = await res.text().catch(() => "");
      if (/Unsupported field .*segment/i.test(errText)) {
        usedServerFilter = false;
        res = await runQuery(false);
      } else {
        console.warn("[vertex-search] Search failed (400):", errText.slice(0, 240));
        return [];
      }
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn(`[vertex-search] Search failed (${res.status}):`, errText.slice(0, 240));
      return [];
    }

    const payload = (await res.json()) as { results?: DiscoveryChunkResult[] };
    let chunks = parseChunks(payload.results, maxCharsPerChunk);

    if (!usedServerFilter && input.segment) {
      const matchingSegment = chunks.filter((c) => c.segment === input.segment);
      if (matchingSegment.length > 0) {
        chunks = matchingSegment;
      }
    }

    return chunks.slice(0, limit);
  } catch (err) {
    console.warn("[vertex-search] Search error (falling back to local catalog/SQL):", err);
    return [];
  }
}
