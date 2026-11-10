import { currentActor, enterFirst } from "@/lib/actor";
import { isChannel } from "@/lib/constants";
import { isThreadRoot, listMessages, parsePostBody, postHumanMessage } from "@/lib/messages";

// GET /api/messages?channel=general            -> o canal inteiro
// GET /api/messages?channel=general&after=120  -> só o que chegou depois da mensagem 120
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const channel = params.get("channel") ?? "";
  if (!isChannel(channel)) {
    return Response.json({ error: "Canal desconhecido." }, { status: 400 });
  }
  const afterRaw = Number(params.get("after") ?? "0");
  const after = Number.isInteger(afterRaw) && afterRaw > 0 ? afterRaw : 0;

  return Response.json(
    { messages: await listMessages(channel, after) },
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

  const parsed = parsePostBody(body);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }
  const author = await currentActor();
  if (!author) return enterFirst();
  if (parsed.threadId && !(await isThreadRoot(parsed.channel, parsed.threadId))) {
    return Response.json({ error: "Essa conversa já não existe neste canal." }, { status: 400 });
  }

  const messages = await postHumanMessage({ ...parsed, author });
  return Response.json({ messages }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
