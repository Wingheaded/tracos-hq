import { currentActor, enterFirst } from "@/lib/actor";
import { crmSearch } from "@/lib/pipedrive";
import { createRoom, listRooms } from "@/lib/rooms";

// GET /api/rooms            -> salas de cliente existentes
// GET /api/rooms?search=xx  -> organizações do Pipedrive com esse nome (só leitura)
export async function GET(request: Request) {
  const search = new URL(request.url).searchParams.get("search");
  if (search !== null) {
    try {
      const hits = await crmSearch(search);
      const seen = new Set<number>();
      const organizations: { id: number; name: string }[] = [];
      for (const hit of hits) {
        if (hit.organizationId === null || !hit.organizationName || seen.has(hit.organizationId)) continue;
        seen.add(hit.organizationId);
        organizations.push({ id: hit.organizationId, name: hit.organizationName });
      }
      return Response.json({ organizations: organizations.slice(0, 8) }, { headers: { "Cache-Control": "no-store" } });
    } catch {
      // Sem Pipedrive a sala cria-se na mesma, só com o nome.
      return Response.json({ organizations: [], crmUnavailable: true }, { headers: { "Cache-Control": "no-store" } });
    }
  }
  return Response.json({ rooms: await listRooms() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "O pedido não é JSON válido." }, { status: 400 });
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const createdBy = await currentActor();
  if (!createdBy) return enterFirst();

  try {
    const result = await createRoom({
      name: typeof record.name === "string" ? record.name : "",
      pipedriveOrgId: typeof record.pipedriveOrgId === "number" ? record.pipedriveOrgId : null,
      createdBy,
    });
    return Response.json(result, { status: result.existed ? 200 : 201 });
  } catch (cause: unknown) {
    return Response.json(
      { error: cause instanceof Error ? cause.message : "Não foi possível criar a sala." },
      { status: 400 },
    );
  }
}
