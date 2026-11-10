import "server-only";

import { roomIdFromChannel, type RoomChannel, type UserName } from "@/lib/constants";
import { db } from "@/lib/db";

/*
  Salas por cliente. Cada sala é um canal com o id "client-<id>" e pode estar
  ligada a uma organização do Pipedrive. A app só lê o Pipedrive para sugerir
  o nome: criar uma sala não escreve nada no CRM.
*/

export type Room = {
  id: number;
  name: string;
  pipedrive_org_id: number | null;
  created_by: string | null;
  created_at: string;
};

export type RoomSummary = Room & { channel: RoomChannel };

const ROOM_COLUMNS = `id, name, pipedrive_org_id, created_by, created_at`;

function withChannel(room: Room): RoomSummary {
  return {
    ...room,
    id: Number(room.id),
    pipedrive_org_id: room.pipedrive_org_id === null ? null : Number(room.pipedrive_org_id),
    channel: `client-${Number(room.id)}`,
  };
}

export async function listRooms(): Promise<RoomSummary[]> {
  const database = await db();
  const rows = await database.all<Room>(`SELECT ${ROOM_COLUMNS} FROM rooms ORDER BY LOWER(name) ASC`);
  return rows.map(withChannel);
}

export async function readRoom(id: number): Promise<RoomSummary | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const database = await db();
  const row = await database.get<Room>(`SELECT ${ROOM_COLUMNS} FROM rooms WHERE id = ?`, [id]);
  return row ? withChannel(row) : null;
}

export async function roomForChannel(channel: string): Promise<RoomSummary | null> {
  const id = roomIdFromChannel(channel);
  return id === null ? null : readRoom(id);
}

export async function createRoom(input: {
  name: string;
  pipedriveOrgId?: number | null;
  createdBy: UserName;
}): Promise<{ room: RoomSummary; existed: boolean }> {
  const name = input.name.trim().replace(/\s+/g, " ").slice(0, 120);
  if (name.length < 2) throw new Error("Dá um nome à sala (pelo menos 2 letras).");
  const orgId =
    typeof input.pipedriveOrgId === "number" && Number.isInteger(input.pipedriveOrgId) && input.pipedriveOrgId > 0
      ? input.pipedriveOrgId
      : null;

  const database = await db();
  const existing = orgId
    ? await database.get<Room>(`SELECT ${ROOM_COLUMNS} FROM rooms WHERE pipedrive_org_id = ?`, [orgId])
    : await database.get<Room>(`SELECT ${ROOM_COLUMNS} FROM rooms WHERE LOWER(name) = LOWER(?)`, [name]);
  if (existing) return { room: withChannel(existing), existed: true };

  const inserted = await database.run(
    `INSERT INTO rooms (name, pipedrive_org_id, created_by, created_at)
     VALUES (?, ?, ?, ?)
     RETURNING id`,
    [name, orgId, input.createdBy, new Date().toISOString()],
  );
  const room = await readRoom(inserted.id);
  if (!room) throw new Error("Não foi possível criar a sala.");
  return { room, existed: false };
}
