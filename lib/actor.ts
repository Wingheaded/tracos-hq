import "server-only";

import { cookies } from "next/headers";
import { SESSION_COOKIE, readSession } from "@/lib/session";

export async function currentActor() {
  const jar = await cookies();
  return readSession(jar.get(SESSION_COOKIE)?.value);
}

export function enterFirst() {
  return Response.json({ error: "Entra primeiro." }, { status: 401 });
}
