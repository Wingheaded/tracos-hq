export const CHANNELS = [
  { id: "general", label: "#general", hint: "Canal da equipa" },
  { id: "clients", label: "#clients", hint: "Trabalho com clientes e orçamentos" },
  { id: "leads", label: "#leads", hint: "Prospeção" },
] as const;

export type BaseChannel = (typeof CHANNELS)[number]["id"];

// Salas por cliente: o canal chama-se "client-<id da sala>" (ver lib/rooms.ts).
export type RoomChannel = `client-${number}`;

export type Channel = BaseChannel | RoomChannel;

const ROOM_CHANNEL = /^client-([1-9]\d{0,8})$/;

export function roomIdFromChannel(value: string): number | null {
  const match = ROOM_CHANNEL.exec(value);
  return match ? Number(match[1]) : null;
}

export const USERS = ["Paulo", "Nelson", "João", "Joana", "Célia", "José"] as const;

export type UserName = (typeof USERS)[number];

// O agente que coordena os outros e o único que fala com o Pipedrive.
// Chamava-se "Orchestrator" até 10/11/2026: o nome antigo continua a ser aceite
// nas menções e nas mensagens já guardadas.
export const GESTOR = "Gestor";
const GESTOR_OLD_NAME = "Orchestrator";

export function isGestor(author: string): boolean {
  return author === GESTOR || author === GESTOR_OLD_NAME;
}

export const AGENTS = [
  { name: GESTOR, detail: "Pipedrive e equipa" },
  { name: "Daniel", detail: "Iluminação" },
  { name: "Tomás", detail: "Acústica" },
  { name: "Maya", detail: "Exterior" },
  { name: "André", detail: "Escritórios" },
  { name: "Inês", detail: "Biofilia" },
  { name: "Leads", detail: "Prospeção" },
] as const;

export const SPECIALISTS = [
  { name: "Daniel", segment: "Lighting", segmentPt: "Iluminação", humanOwner: "João", catalogFile: "daniel-lighting.json", folder: "iluminacao" },
  { name: "Tomás", segment: "Acoustics", segmentPt: "Acústica e Revestimentos", humanOwner: "Joana", catalogFile: "tomas-acoustics.json", folder: "acustica" },
  { name: "Maya", segment: "Outdoor furniture", segmentPt: "Exterior e Hospitality", humanOwner: "Paulo", catalogFile: "maya-outdoor.json", folder: "exterior" },
  { name: "André", segment: "Corporate / workplace", segmentPt: "Escritórios e Contract", humanOwner: "Célia", catalogFile: "andre-corporate.json", folder: "escritorios" },
  { name: "Inês", segment: "Biophilia", segmentPt: "Biofilia e Jardins", humanOwner: "Nelson", catalogFile: "ines-biophilia.json", folder: "biofilia" },
] as const;

export type SpecialistName = (typeof SPECIALISTS)[number]["name"];

export function isSpecialistName(value: string): value is SpecialistName {
  return SPECIALISTS.some((specialist) => specialist.name === value);
}

export function isBaseChannel(value: string): value is BaseChannel {
  return CHANNELS.some((channel) => channel.id === value);
}

export function isChannel(value: string): value is Channel {
  return isBaseChannel(value) || ROOM_CHANNEL.test(value);
}

export function isUserName(value: string): value is UserName {
  return USERS.some((user) => user === value);
}
