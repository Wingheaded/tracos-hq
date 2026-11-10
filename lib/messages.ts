import { db } from "@/lib/db";
import { isChannel, type Channel, type UserName } from "@/lib/constants";
import type { Message } from "@/lib/message";

/*
  Conversas por assunto: uma mensagem com thread_id nulo abre um assunto.
  As respostas guardam em thread_id o id dessa primeira mensagem. Um agente
  responde sempre dentro do assunto da pergunta e só lê esse assunto.
*/

const MESSAGE_COLUMNS = `id, channel, author, author_type, content, meta_json, created_at, thread_id`;

function normalize(message: Message): Message {
  return {
    ...message,
    id: Number(message.id),
    thread_id: message.thread_id === null || message.thread_id === undefined ? null : Number(message.thread_id),
  };
}

/** Todas as mensagens do canal, ou só as que chegaram depois de afterId. */
export async function listMessages(channel: Channel, afterId = 0): Promise<Message[]> {
  const database = await db();
  const rows = await database.all<Message>(
    `SELECT ${MESSAGE_COLUMNS}
     FROM messages
     WHERE channel = ? AND id > ?
     ORDER BY id ASC`,
    [channel, afterId],
  );
  return rows.map(normalize);
}

/**
 * Contexto para um agente. Com threadId devolve a mensagem que abriu o assunto
 * e as últimas respostas. Sem threadId devolve as últimas mensagens soltas do
 * canal (as que não pertencem a nenhum assunto).
 */
export async function recentMessages(channel: Channel, limit = 12, threadId?: number): Promise<Message[]> {
  const database = await db();
  if (threadId) {
    const rows = (
      await database.all<Message>(
        `SELECT ${MESSAGE_COLUMNS}
         FROM messages
         WHERE channel = ? AND (id = ? OR thread_id = ?)
         ORDER BY id ASC`,
        [channel, threadId, threadId],
      )
    ).map(normalize);
    if (rows.length <= limit) return rows;
    const root = rows.find((message) => message.id === threadId);
    const tail = rows.slice(-(limit - 1)).filter((message) => message.id !== threadId);
    return root ? [root, ...tail] : rows.slice(-limit);
  }
  const rows = await database.all<Message>(
    `SELECT ${MESSAGE_COLUMNS}
     FROM messages
     WHERE channel = ? AND thread_id IS NULL
     ORDER BY id ASC`,
    [channel],
  );
  return rows.slice(-limit).map(normalize);
}

/** Confirma que threadId é uma mensagem que abre um assunto neste canal. */
export async function isThreadRoot(channel: Channel, threadId: number): Promise<boolean> {
  const database = await db();
  const row = await database.get<{ id: number }>(
    `SELECT id FROM messages WHERE id = ? AND channel = ? AND thread_id IS NULL`,
    [threadId, channel],
  );
  return Boolean(row);
}

export async function postHumanMessage(input: {
  channel: Channel;
  author: UserName;
  content: string;
  threadId?: number;
}): Promise<Message[]> {
  const database = await db();
  const inserted = await database.run(
    `INSERT INTO messages (channel, author, author_type, content, meta_json, created_at, thread_id)
     VALUES (?, ?, 'human', ?, NULL, ?, ?)
     RETURNING id`,
    [input.channel, input.author, input.content, new Date().toISOString(), input.threadId ?? null],
  );
  const message = await database.get<Message>(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE id = ?`, [inserted.id]);
  return message ? [normalize(message)] : [];
}

export async function insertAgentMessage(input: {
  channel: Channel;
  author: string;
  content: string;
  meta?: Record<string, unknown> | null;
  threadId?: number;
}): Promise<Message> {
  const database = await db();
  const inserted = await database.run(
    `INSERT INTO messages (channel, author, author_type, content, meta_json, created_at, thread_id)
     VALUES (?, ?, 'agent', ?, ?, ?, ?)
     RETURNING id`,
    [
      input.channel,
      input.author,
      input.content,
      input.meta ? JSON.stringify(input.meta) : null,
      new Date().toISOString(),
      input.threadId ?? null,
    ],
  );
  const message = await database.get<Message>(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE id = ?`, [inserted.id]);
  if (!message) throw new Error("Não foi possível guardar a mensagem.");
  return normalize(message);
}

export async function readMessage(id: number): Promise<Message | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const database = await db();
  const row = await database.get<Message>(`SELECT ${MESSAGE_COLUMNS} FROM messages WHERE id = ?`, [id]);
  return row ? normalize(row) : null;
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

/** Lê threadId de um pedido. undefined = sem assunto, null = valor inválido. */
export function parseThreadId(value: unknown): number | undefined | null {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return value;
  return null;
}

export function parsePostBody(body: unknown):
  | { ok: true; channel: Channel; content: string; threadId?: number }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Falta o conteúdo da mensagem." };
  }

  const record = body as Record<string, unknown>;
  const channel = typeof record.channel === "string" ? record.channel : "";
  const content = typeof record.content === "string" ? record.content.trim() : "";
  const threadId = parseThreadId(record.threadId);

  if (!isChannel(channel)) return { ok: false, error: "Canal desconhecido." };
  if (threadId === null) return { ok: false, error: "Conversa desconhecida." };
  if (!content) return { ok: false, error: "Escreve uma mensagem antes de enviar." };
  if (content.length > 4000) {
    return { ok: false, error: "A mensagem é demasiado longa (4000 caracteres)." };
  }

  return { ok: true, channel, content, threadId };
}
