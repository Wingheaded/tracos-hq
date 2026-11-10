import { NextResponse } from "next/server";
import { createAccounts, hasAccounts, passwordMatches, readLogin, readPasswordMap } from "@/lib/accounts";
import { isUserName } from "@/lib/constants";
import { currentActor } from "@/lib/actor";
import { SESSION_COOKIE, sessionCookie, signSession } from "@/lib/session";

function signed(name: Parameters<typeof signSession>[0], body: unknown, status = 200) {
  return signSession(name).then((token) => {
    const response = NextResponse.json(body, { status });
    const cookie = sessionCookie(token);
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  });
}

export async function GET() {
  const name = await currentActor();
  if (name) return NextResponse.json({ name, needsSetup: false });
  const accounts = await hasAccounts();
  return NextResponse.json({ needsSetup: !accounts }, { status: accounts ? 401 : 200 });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "O pedido não é JSON válido." }, { status: 400 });
  }
  const record = body && typeof body === "object" ? (body as { setup?: unknown; passwords?: unknown; enterAs?: unknown }) : {};

  try {
    if (record.setup === true) {
      if (await hasAccounts()) return NextResponse.json({ error: "As contas já existem." }, { status: 409 });
      const passwords = readPasswordMap(record.passwords);
      if (!passwords) {
        return NextResponse.json({ error: "Cada palavra-passe precisa de pelo menos 8 caracteres." }, { status: 400 });
      }
      if (typeof record.enterAs !== "string" || !isUserName(record.enterAs)) {
        return NextResponse.json({ error: "Escolhe com que nome entras agora." }, { status: 400 });
      }
      await createAccounts(passwords);
      return signed(record.enterAs, { name: record.enterAs });
    }

    const login = readLogin(body);
    if (!login) return NextResponse.json({ error: "Escolhe o nome e a palavra-passe." }, { status: 400 });
    if (!(await hasAccounts())) return NextResponse.json({ error: "Ainda falta definir as palavras-passe." }, { status: 409 });
    if (!(await passwordMatches(login.name, login.password))) {
      return NextResponse.json({ error: "Nome ou palavra-passe incorretos." }, { status: 401 });
    }
    return signed(login.name, { name: login.name });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível entrar.";
    const safe = /sessão não está configurada/i.test(message) ? message : "Não foi possível entrar.";
    return NextResponse.json({ error: safe }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
