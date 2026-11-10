import { currentActor, enterFirst } from "@/lib/actor";
import { isApprovalType } from "@/lib/approval";
import { listApprovals, pipedriveWritesEnabled } from "@/lib/approvals";
import { isChannel, type Channel } from "@/lib/constants";
import { markNoteOfferProposed } from "@/lib/messages";
import { gestorProposeCrmWrite } from "@/lib/orchestrator";

export async function GET() {
  return Response.json(
    { approvals: await listApprovals(), pipedriveWrites: pipedriveWritesEnabled() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "O pedido não é JSON válido." }, { status: 400 });
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (typeof record.type !== "string" || !isApprovalType(record.type)) {
    return Response.json({ error: "Escolhe uma nota, uma atividade ou uma lead." }, { status: 400 });
  }
  const createdBy = await currentActor();
  if (!createdBy) return enterFirst();
  const reason = typeof record.reason === "string" ? record.reason : "";
  const channel: Channel = typeof record.channel === "string" && isChannel(record.channel) ? record.channel : "leads";
  const messageId = typeof record.messageId === "number" ? record.messageId : undefined;

  try {
    const result = await gestorProposeCrmWrite(record.type, record.payload, reason, createdBy, channel);
    if (result.status === "duplicate") {
      return Response.json(
        {
          duplicate: {
            message: result.message,
            match: result.match,
            noteOffer: result.noteOffer,
            messageId: result.messageId,
          },
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (record.type === "note" && messageId) await markNoteOfferProposed(messageId);
    return Response.json({ approval: result.approval }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível propor a aprovação.";
    const status = /falta|inválid|precisa de um registo|demasiado/i.test(message) ? 400 : 502;
    return Response.json({ error: message }, { status });
  }
}
