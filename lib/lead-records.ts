import "server-only";

import { db, transaction } from "@/lib/db";
import { limitLeadSegments, type ParsedLead } from "@/lib/lead-parse";
import {
  LEAD_SEGMENT_LABEL,
  LEAD_STATUS_LABEL,
  type LeadBoardLead,
  type LeadBoardSearch,
  type LeadRowStatus,
  type LeadTableRow,
} from "@/lib/message";

const STATUSES = new Set<LeadRowStatus>(["new", "approved", "sent", "duplicate"]);

type LeadRow = {
  id: number;
  search_id: string | null;
  company: string | null;
  website: string | null;
  city: string | null;
  sector: string | null;
  why_it_fits: string | null;
  segments: string | null;
  general_contact: string | null;
  source_url: string | null;
  status: string | null;
};

function asStatus(value: string | null): LeadRowStatus {
  return value && STATUSES.has(value as LeadRowStatus) ? (value as LeadRowStatus) : "new";
}

function parseSegments(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function toBoardLead(row: LeadRow): LeadBoardLead {
  return {
    id: Number(row.id),
    company: row.company?.trim() ?? "",
    city: row.city?.trim() ?? "",
    sector: row.sector?.trim() ?? "",
    whyItFits: row.why_it_fits?.trim() ?? "",
    segments: limitLeadSegments(row.why_it_fits?.trim() ?? "", parseSegments(row.segments)),
    website: row.website?.trim() ?? "",
    generalContact: row.general_contact?.trim() ?? "",
    sourceUrl: row.source_url?.trim() ?? "",
    status: asStatus(row.status),
  };
}

export async function saveSearch(input: {
  query: string;
  createdBy: string;
  fallback: boolean;
  leads: ParsedLead[];
}): Promise<{ searchId: number; rows: LeadTableRow[] }> {
  return transaction(async (database) => {
    const search = await database.run(
      `INSERT INTO searches (query, created_by, created_at, fallback)
       VALUES (?, ?, ?, ?)
       RETURNING id`,
      [input.query, input.createdBy, new Date().toISOString(), input.fallback ? 1 : 0],
    );
    const searchId = Number(search.id);
    const rows: LeadTableRow[] = [];
    for (const lead of input.leads) {
      const inserted = await database.run(
        `INSERT INTO leads (search_id, company, website, city, sector, why_it_fits, segments, general_contact, source_url, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')
         RETURNING id`,
        [
          String(searchId),
          lead.company,
          lead.website,
          lead.city,
          lead.sector,
          lead.whyItFits,
          JSON.stringify(lead.segments),
          lead.generalContact,
          lead.sourceUrl,
        ],
      );
      rows.push({
        id: Number(inserted.id),
        company: lead.company,
        city: lead.city,
        whyItFits: lead.whyItFits,
        segments: lead.segments,
        sourceUrl: lead.sourceUrl,
        status: "new",
      });
    }
    return { searchId, rows };
  });
}

export async function attachSearchMessage(searchId: number, messageId: number) {
  const database = await db();
  await database.run(`UPDATE searches SET message_id = ? WHERE id = ?`, [messageId, searchId]);
}

export async function readStoredLead(id: number): Promise<(LeadBoardLead & { searchId: string }) | null> {
  const database = await db();
  const row = await database.get<LeadRow>(`SELECT * FROM leads WHERE id = ?`, [id]);
  if (!row) return null;
  return { ...toBoardLead(row), searchId: row.search_id ?? "" };
}

async function patchMessageStatus(messageId: number, leadId: number, status: LeadRowStatus) {
  const database = await db();
  const row = await database.get<{ meta_json: string | null }>(`SELECT meta_json FROM messages WHERE id = ?`, [messageId]);
  if (!row?.meta_json) return;
  try {
    const meta = JSON.parse(row.meta_json) as { leadsTable?: { rows?: { id?: number; status?: string }[] } };
    const rows = meta.leadsTable?.rows;
    if (!Array.isArray(rows)) return;
    let changed = false;
    for (const item of rows) {
      if (item?.id === leadId) {
        item.status = status;
        changed = true;
      }
    }
    if (!changed) return;
    await database.run(`UPDATE messages SET meta_json = ? WHERE id = ?`, [JSON.stringify(meta), messageId]);
  } catch {
    return;
  }
}

export async function setLeadStatus(leadId: number, status: LeadRowStatus) {
  const database = await db();
  const lead = await database.get<{ search_id: string | null }>(`SELECT search_id FROM leads WHERE id = ?`, [leadId]);
  if (!lead) return;
  await database.run(`UPDATE leads SET status = ? WHERE id = ?`, [status, leadId]);
  const searchId = Number(lead.search_id);
  if (!Number.isInteger(searchId) || searchId <= 0) return;
  const search = await database.get<{ message_id: number | null }>(`SELECT message_id FROM searches WHERE id = ?`, [searchId]);
  if (!search?.message_id) return;
  await patchMessageStatus(Number(search.message_id), leadId, status);
}

export async function listLeadBoard(): Promise<LeadBoardSearch[]> {
  const database = await db();
  const searches = await database.all<{
    id: number;
    query: string;
    created_by: string | null;
    created_at: string;
    fallback: number;
  }>(
    `SELECT id, query, created_by, created_at, fallback
     FROM searches
     ORDER BY id DESC`,
  );
  const leads = await database.all<LeadRow>(`SELECT * FROM leads ORDER BY id ASC`);
  return searches.map((search) => ({
    id: Number(search.id),
    query: search.query,
    createdBy: search.created_by,
    createdAt: search.created_at,
    fallback: Number(search.fallback) === 1,
    leads: leads.filter((lead) => lead.search_id === String(search.id)).map(toBoardLead),
  }));
}

function csvCell(value: string) {
  if (/[",\n\r]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

export async function leadsCsv(): Promise<string> {
  const header = [
    "empresa",
    "cidade",
    "sector",
    "porque encaixa",
    "segmentos",
    "site",
    "contacto",
    "fonte",
    "estado",
    "pesquisa",
  ];
  const lines = [header.join(",")];
  for (const search of await listLeadBoard()) {
    for (const lead of search.leads) {
      lines.push(
        [
          lead.company,
          lead.city,
          lead.sector,
          lead.whyItFits,
          lead.segments.map((segment) => LEAD_SEGMENT_LABEL[segment] ?? segment).join("; "),
          lead.website,
          lead.generalContact,
          lead.sourceUrl,
          LEAD_STATUS_LABEL[lead.status],
          search.query,
        ]
          .map(csvCell)
          .join(","),
      );
    }
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
