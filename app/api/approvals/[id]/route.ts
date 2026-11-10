import { currentActor, enterFirst } from "@/lib/actor";
import { APPROVAL_ALREADY_DECIDED, APPROVAL_IN_PROGRESS, APPROVAL_NOT_FOUND, decideApproval } from "@/lib/approvals";

export const maxDuration = 300;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return Response.json({ error: "A aprovação não foi encontrada." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "O pedido não é JSON válido." }, { status: 400 });
  }
  const record = body && typeof body === "object" ? (body as { decision?: unknown }) : {};
  if (record.decision !== "approve" && record.decision !== "reject") {
    return Response.json({ error: "Escolhe aprovar ou rejeitar." }, { status: 400 });
  }
  const decidedBy = await currentActor();
  if (!decidedBy) return enterFirst();

  try {
    const approval = await decideApproval(id, record.decision, decidedBy);
    return Response.json({ approval }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível decidir a aprovação.";
    const status =
      message === APPROVAL_NOT_FOUND ? 404 : message === APPROVAL_ALREADY_DECIDED || message === APPROVAL_IN_PROGRESS ? 409 : 502;
    return Response.json({ error: message }, { status });
  }
}
