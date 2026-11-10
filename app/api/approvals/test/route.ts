import { currentActor, enterFirst } from "@/lib/actor";
import { proposeCasaMareVisit } from "@/lib/approvals";
import { productionNotFound } from "@/lib/dev-only";

export async function POST() {
  const denied = productionNotFound();
  if (denied) return denied;
  const createdBy = await currentActor();
  if (!createdBy) return enterFirst();

  try {
    const approval = await proposeCasaMareVisit(createdBy);
    return Response.json({ approval }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível criar a aprovação de teste.";
    return Response.json({ error: message }, { status: 502 });
  }
}
