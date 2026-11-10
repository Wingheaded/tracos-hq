import { db } from "@/lib/db";
import { isChannel, type Channel, type UserName } from "@/lib/constants";
import type { Message } from "@/lib/message";

const MESSAGE_COLUMNS = `id, channel, author, author_type, content, meta_json, created_at`;

export async function listMessages(channel: Channel): Promise<Message[]> {
  const database = await db();
  return database.all<Message>(
    `SELECT ${MESSAGE_COLUMNS}
     FROM messages
     WHERE channel = ?
     ORDER BY id ASC`,
    [channel],
  );
}

export async function recentMessages(channel: Channel, limit = 12): Promise<Message[]> {
  const messages = await listMessages(channel);
  return messages.slice(-limit);
}

export async function postHumanMessage(input: {
  channel: Channel;
  author: UserName;
  content: string;
}): Promise<Message[]> {
  const database = await db();
  const inserted = await database.run(
    `INSERT INTO messages (channel, author, author_type, content, meta_json, created_at)
     VALUES (?, ?, 'human', ?, NULL, ?)
     RETURNING id`,
    [input.channel, input.author, input.content, new Date().toISOString()],
  );
  const message = await database.get<Message>(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE id = ?`, [inserted.id]);
  return message ? [message] : [];
}

export async function insertAgentMessage(input: {
  channel: Channel;
  author: string;
  content: string;
  meta?: Record<string, unknown> | null;
}): Promise<Message> {
  const database = await db();
  const inserted = await database.run(
    `INSERT INTO messages (channel, author, author_type, content, meta_json, created_at)
     VALUES (?, ?, 'agent', ?, ?, ?)
     RETURNING id`,
    [
      input.channel,
      input.author,
      input.content,
      input.meta ? JSON.stringify(input.meta) : null,
      new Date().toISOString(),
    ],
  );
  const message = await database.get<Message>(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE id = ?`, [inserted.id]);
  if (!message) throw new Error("Não foi possível guardar a mensagem.");
  return message;
}

export async function readMessage(id: number): Promise<Message | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const database = await db();
  const row = await database.get<Message>(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE id = ?`, [id]);
  return row ?? null;
}

export async function markNoteOfferProposed(messageId: number) {
  if (!Number.isInteger(messageId) || messageId <= 0) return;
  const database = await db();
  const row = await database.get<{ meta_json: string | null }>(`SELECT meta_json FROM messages WHERE id = ?`, [messageId]);
  if (!row?.meta_json) return;
  try {
    const meta = JSON.parse(row.meta_json) as { noteOffer?: { proposed?: boolean } };
    if (!meta.noteOffer || typeof meta.noteOffer !== "object") return;
    meta.noteOffer.proposed = true;
    await database.run(`UPDATE messages SET meta_json = ? WHERE id = ?`, [JSON.stringify(meta), messageId]);
  } catch {
    return;
  }
}

export function parsePostBody(body: unknown):
  | { ok: true; channel: Channel; content: string }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Falta o conteúdo da mensagem." };
  }

  const record = body as Record<string, unknown>;
  const channel = typeof record.channel === "string" ? record.channel : "";
  const content = typeof record.content === "string" ? record.content.trim() : "";

  if (!isChannel(channel)) return { ok: false, error: "Canal desconhecido." };
  if (!content) return { ok: false, error: "Escreve uma mensagem antes de enviar." };
  if (content.length > 4000) {
    return { ok: false, error: "A mensagem é demasiado longa (4000 caracteres)." };
  }

  return { ok: true, channel, content };
}
