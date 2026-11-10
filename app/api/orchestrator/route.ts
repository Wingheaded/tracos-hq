import { parseThreadId } from "@/lib/messages";
import { currentActor, enterFirst } from "@/lib/actor";
import { isChannel } from "@/lib/constants";
import { mentionsOrchestrator, type SpecialistStreamEvent } from "@/lib/message";
import { answerOrchestrator } from "@/lib/orchestrator";

export const maxDuration = 300;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "O pedido não é JSON válido." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return Response.json({ error: "Falta o conteúdo da mensagem." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const channel = typeof record.channel === "string" ? record.channel : "";
  const content = typeof record.content === "string" ? record.content.trim() : "";
  const continued = record.continued === true;
  const threadId = parseThreadId(record.threadId);
  if (threadId === null) return Response.json({ error: "Conversa desconhecida." }, { status: 400 });
  const author = await currentActor();

  if (!author) return enterFirst();
  if (!isChannel(channel)) return Response.json({ error: "Canal desconhecido." }, { status: 400 });
  if (!content) return Response.json({ error: "Escreve uma mensagem antes de enviar." }, { status: 400 });
  if (!continued && !mentionsOrchestrator(content)) {
    return Response.json({ error: "O Orchestrator não foi mencionado." }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const pending: SpecialistStreamEvent[] = [];
  let settled = false;
  let wake: (() => void) | null = null;
  let started = false;

  const send = (event: SpecialistStreamEvent) => {
    pending.push(event);
    wake?.();
    wake = null;
  };

  const stream = new ReadableStream({
    async pull(controller) {
      if (!started) {
        started = true;
        answerOrchestrator({
          channel,
          content,
          createdBy: author,
          threadId,
          onConsulted: (names) => send({ type: "consulted", names }),
          onStatus: (text) => send({ type: "status", text }),
          onDelta: (text) => send({ type: "delta", text }),
        }).then(
          (message) => {
            send({ type: "message", message });
            settled = true;
            wake?.();
            wake = null;
          },
          (error: unknown) => {
            const detail = error instanceof Error ? error.message : "O Orchestrator não conseguiu responder.";
            const safe = /api key|bearer|authorization|token/i.test(detail)
              ? "O pedido ao modelo falhou."
              : detail.slice(0, 300);
            send({ type: "error", error: safe });
            settled = true;
            wake?.();
            wake = null;
          },
        );
      }

      while (pending.length === 0 && !settled) {
        await new Promise<void>((resolve) => {
          if (pending.length > 0 || settled) {
            resolve();
            return;
          }
          wake = resolve;
        });
      }

      const event = pending.shift();
      if (!event) {
        controller.close();
        return;
      }
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
