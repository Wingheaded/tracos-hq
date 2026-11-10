import { isUserName, type UserName } from "@/lib/constants";

export const SESSION_COOKIE = "tracos_session";
const SESSION_MS = 14 * 24 * 60 * 60 * 1000;

function secret() {
  const value = process.env.SESSION_SECRET?.trim();
  if (!value || value.length < 16) return null;
  return value;
}

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function base64UrlToBytes(value: string) {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function sign(value: string, key: string) {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(value));
  return bytesToBase64Url(new Uint8Array(signature));
}

function sameText(left: string, right: string) {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return diff === 0;
}

export async function signSession(name: UserName) {
  const key = secret();
  if (!key) throw new Error("A sessão não está configurada.");
  const payload = bytesToBase64Url(
    new TextEncoder().encode(JSON.stringify({ name, exp: Date.now() + SESSION_MS })),
  );
  return `${payload}.${await sign(payload, key)}`;
}

export async function readSession(token: string | undefined): Promise<UserName | null> {
  const key = secret();
  if (!key || !token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = await sign(payload, key);
  if (!sameText(signature, expected)) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payload))) as { name?: unknown; exp?: unknown };
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return typeof parsed.name === "string" && isUserName(parsed.name) ? parsed.name : null;
  } catch {
    return null;
  }
}

export function sessionCookie(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MS / 1000,
    },
  };
}
