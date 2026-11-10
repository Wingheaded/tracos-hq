"use client";

import { AgentMarkdown } from "@/components/agent-markdown";
import { logout, useCurrentUser } from "@/components/current-user";
import { LeadTable } from "@/components/lead-table";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AGENTS, CHANNELS, type Channel } from "@/lib/constants";
import {
  consultedNames,
  leadTable,
  continuationAgent,
  mentionedSpecialists,
  mentionsLeads,
  mentionsOrchestrator,
  noteOffer,
  quoteCard,
  type Message,
  type NoteOffer,
  type SpecialistStreamEvent,
} from "@/lib/message";
import type { RoomSummary } from "@/lib/rooms";

/*
  Como o chat está organizado:
  - Um canal (ou sala de cliente) mostra só as mensagens que abrem um assunto.
  - As respostas a um assunto abrem num painel ao lado ("Conversa").
  - Um agente responde sempre dentro do assunto da pergunta.
  - De poucos em poucos segundos a app vai buscar o que os colegas escreveram.
*/

const POLL_MS = 4000;

function formatTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("pt-PT", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Europe/Lisbon",
  });
}

function formatDay(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("pt-PT", { day: "numeric", month: "short", timeZone: "Europe/Lisbon" });
}

function agentDetail(name: string) {
  return AGENTS.find((agent) => agent.name === name)?.detail ?? "Agente";
}

type ChatMessage = Message & { pending?: boolean; status?: string };

const EMPTY_MESSAGES: ChatMessage[] = [];

type LoadState = {
  channel: Channel;
  messages: ChatMessage[];
  error: string | null;
};

type Scope = "channel" | "thread";

/** Junta mensagens novas sem repetir ids. */
function mergeMessages(current: ChatMessage[], incoming: Message[]): ChatMessage[] {
  if (incoming.length === 0) return current;
  const known = new Set(current.map((message) => message.id));
  const fresh = incoming.filter((message) => !known.has(message.id));
  return fresh.length === 0 ? current : [...current, ...fresh];
}

function withoutDuplicates(messages: ChatMessage[]): ChatMessage[] {
  const seen = new Set<number>();
  return messages.filter((message) => {
    if (seen.has(message.id)) return false;
    seen.add(message.id);
    return true;
  });
}

async function readSpecialistStream(
  response: Response,
  onEvent: (event: SpecialistStreamEvent) => void,
) {
  if (!response.body) throw new Error("A resposta não chegou.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";
    for (const chunk of chunks) {
      const line = chunk.trim();
      if (!line.startsWith("data:")) continue;
      onEvent(JSON.parse(line.slice(5).trim()) as SpecialistStreamEvent);
    }
  }
}

export function ChatScreen() {
  const [channel, setChannel] = useState<Channel>("general");
  const author = useCurrentUser();
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [openThread, setOpenThread] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [threadDraft, setThreadDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [offerBusy, setOfferBusy] = useState<number | null>(null);
  const [leadBusy, setLeadBusy] = useState<number | null>(null);
  const [roomFormOpen, setRoomFormOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const threadListRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const threadComposerRef = useRef<HTMLTextAreaElement>(null);
  const channelRef = useRef(channel);
  const sendingRef = useRef(false);
  const lastIdRef = useRef(0);
  const replyAbort = useRef<AbortController | null>(null);
  const pendingId = useRef(0);

  useEffect(() => {
    channelRef.current = channel;
    return () => {
      replyAbort.current?.abort();
    };
  }, [channel]);

  const room = rooms.find((item) => item.channel === channel) ?? null;
  const base = CHANNELS.find((item) => item.id === channel) ?? null;
  const title = room ? room.name : (base?.label.replace("#", "") ?? "Sala");
  const label = room ? room.name : (base?.label ?? "esta sala");
  const hint = room
    ? room.pipedrive_org_id
      ? `Sala de cliente · organização ${room.pipedrive_org_id} no Pipedrive`
      : "Sala de cliente · sem ligação ao Pipedrive"
    : (base?.hint ?? "Sala de cliente");

  const showing = loaded?.channel === channel ? loaded : null;
  const messages = showing?.messages ?? EMPTY_MESSAGES;
  const loading = showing === null;
  const error = sendError ?? showing?.error ?? null;

  const roots = useMemo(() => messages.filter((message) => message.thread_id === null), [messages]);
  const replies = useMemo(() => {
    const byThread = new Map<number, ChatMessage[]>();
    for (const message of messages) {
      if (message.thread_id === null) continue;
      const list = byThread.get(message.thread_id) ?? [];
      list.push(message);
      byThread.set(message.thread_id, list);
    }
    return byThread;
  }, [messages]);
  const threadRoot = openThread === null ? null : (roots.find((message) => message.id === openThread) ?? null);
  const threadReplies = openThread === null ? EMPTY_MESSAGES : (replies.get(openThread) ?? EMPTY_MESSAGES);

  useEffect(() => {
    lastIdRef.current = messages.reduce((max, message) => (message.id > max ? message.id : max), 0);
  }, [messages]);

  // Salas de cliente.
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/rooms", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as { rooms?: RoomSummary[] };
        setRooms(data.rooms ?? []);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  // Carrega o canal ao abrir.
  useEffect(() => {
    const controller = new AbortController();
    const requested = channel;

    fetch(`/api/messages?channel=${requested}`, { signal: controller.signal })
      .then(async (response) => {
        const data = (await response.json()) as { messages?: Message[]; error?: string };
        if (!response.ok) throw new Error(data.error ?? "Não foi possível carregar as mensagens.");
        if (channelRef.current !== requested) return;
        setLoaded({ channel: requested, messages: data.messages ?? [], error: null });
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        if (channelRef.current !== requested) return;
        setLoaded({
          channel: requested,
          messages: [],
          error: cause instanceof Error ? cause.message : "Não foi possível carregar as mensagens.",
        });
      });

    return () => controller.abort();
  }, [channel]);

  // Vai buscar o que os colegas escreveram. Pára com o separador escondido e
  // enquanto esta pessoa espera uma resposta de agente, para não a mostrar duas vezes.
  useEffect(() => {
    const requested = channel;
    let busy = false;
    const timer = window.setInterval(() => {
      if (busy || document.hidden || sendingRef.current) return;
      busy = true;
      fetch(`/api/messages?channel=${requested}&after=${lastIdRef.current}`)
        .then(async (response) => {
          if (!response.ok) return;
          const data = (await response.json()) as { messages?: Message[] };
          const incoming = data.messages ?? [];
          if (incoming.length === 0 || channelRef.current !== requested || sendingRef.current) return;
          setLoaded((current) => {
            if (!current || current.channel !== requested) return current;
            const merged = mergeMessages(current.messages, incoming);
            return merged === current.messages ? current : { ...current, messages: merged };
          });
        })
        .catch(() => undefined)
        .finally(() => {
          busy = false;
        });
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [channel]);

  // Desce ao fim só quando chega um assunto novo ou uma resposta nova.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [roots.length, channel]);

  useEffect(() => {
    const list = threadListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [threadReplies, openThread]);

  function mention(name: string) {
    const insert = (current: string) => {
      const spacer = current.length === 0 || current.endsWith(" ") ? "" : " ";
      return `${current}${spacer}@${name} `;
    };
    if (openThread !== null) {
      setThreadDraft(insert);
      threadComposerRef.current?.focus();
    } else {
      setDraft(insert);
      composerRef.current?.focus();
    }
  }

  function openChannel(next: Channel) {
    setSendError(null);
    setOpenThread(null);
    setThreadDraft("");
    setChannel(next);
  }

  async function proposeNote(message: ChatMessage, offer: NoteOffer) {
    setOfferBusy(message.id);
    setSendError(null);
    try {
      const response = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "note",
          payload: {
            content: offer.content,
            org_id: offer.org_id,
            person_id: offer.person_id,
            lead_id: offer.lead_id,
          },
          reason: "Nota sobre um registo que já está no Pipedrive.",
          createdBy: author,
          channel,
          messageId: message.id,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Não foi possível propor a nota.");
      setLoaded((current) => {
        if (!current) return current;
        return {
          ...current,
          messages: current.messages.map((item) => {
            if (item.id !== message.id || !item.meta_json) return item;
            const meta = JSON.parse(item.meta_json) as { noteOffer?: NoteOffer };
            if (!meta.noteOffer) return item;
            return { ...item, meta_json: JSON.stringify({ ...meta, noteOffer: { ...meta.noteOffer, proposed: true } }) };
          }),
        };
      });
    } catch (cause: unknown) {
      setSendError(cause instanceof Error ? cause.message : "Não foi possível propor a nota.");
    } finally {
      setOfferBusy(null);
    }
  }

  async function proposeLeads(messageId: number, ids: number[]) {
    setLeadBusy(messageId);
    setSendError(null);
    const target = channel;
    try {
      const response = await fetch("/api/leads/propose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, leadIds: ids, createdBy: author }),
      });
      const data = (await response.json()) as { error?: string; warning?: string };
      if (!response.ok) throw new Error(data.error ?? "Não foi possível propor as leads.");
      if (channelRef.current !== target) return;
      const listed = await fetch(`/api/messages?channel=${target}`);
      const payload = (await listed.json()) as { messages?: Message[]; error?: string };
      if (!listed.ok) throw new Error(payload.error ?? "Não foi possível carregar as mensagens.");
      if (channelRef.current !== target) return;
      setLoaded({ channel: target, messages: payload.messages ?? [], error: null });
      if (data.warning) setSendError(data.warning);
    } catch (cause: unknown) {
      if (channelRef.current === target) {
        setSendError(cause instanceof Error ? cause.message : "Não foi possível propor as leads.");
      }
    } finally {
      setLeadBusy(null);
    }
  }

  async function sendMessage(scope: Scope) {
    const content = (scope === "thread" ? threadDraft : draft).trim();
    if (!content || sending) return;
    if (scope === "thread" && openThread === null) return;
    const target = channel;
    const replyTo = scope === "thread" ? (openThread ?? undefined) : undefined;
    replyAbort.current?.abort();
    const abort = new AbortController();
    replyAbort.current = abort;
    const stillHere = () => channelRef.current === target && replyAbort.current === abort;

    setSending(true);
    sendingRef.current = true;
    setSendError(null);
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: target, author, content, threadId: replyTo }),
        signal: abort.signal,
      });
      const data = (await response.json()) as { messages?: Message[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Não foi possível enviar a mensagem.");
      const posted = data.messages?.[0];
      if (!posted) throw new Error("Não foi possível enviar a mensagem.");
      if (!stillHere()) return;

      // Histórico do assunto, já com a mensagem acabada de enviar.
      const threadSoFar: Message[] =
        replyTo === undefined
          ? [posted]
          : [
              ...messages.filter((message) => message.id > 0 && (message.id === replyTo || message.thread_id === replyTo)),
              posted,
            ];

      setLoaded((current) => {
        if (!current || current.channel !== target) return current;
        return { ...current, messages: mergeMessages(current.messages, [posted]) };
      });
      if (scope === "thread") setThreadDraft("");
      else setDraft("");

      const namedSpecialists = mentionedSpecialists(content);
      const namedOrchestrator = mentionsOrchestrator(content);
      const namedLeads = target === "leads" && mentionsLeads(content);
      // Sem menção, só se continua com o último agente dentro de um assunto já aberto.
      const follow =
        replyTo !== undefined && namedSpecialists.length === 0 && !namedOrchestrator && !namedLeads
          ? continuationAgent(threadSoFar, target)
          : null;
      const specialists =
        namedSpecialists.length > 0
          ? namedSpecialists
          : follow && follow !== "Orchestrator" && follow !== "Leads"
            ? [follow]
            : [];
      const wantsOrchestrator = namedOrchestrator || follow === "Orchestrator";
      const wantsLeads = target === "leads" && (namedLeads || follow === "Leads");
      if (specialists.length === 0 && !wantsOrchestrator && !wantsLeads) return;

      // A resposta do agente fica no assunto da pergunta. Se a pergunta abriu
      // um assunto novo, o painel da conversa abre-se para a mostrar.
      const threadId = replyTo ?? posted.id;
      if (replyTo === undefined) setOpenThread(posted.id);

      const streamReply = async (
        authorName: string,
        url: string,
        body: Record<string, unknown>,
        failure: string,
        initialStatus: string | null,
      ) => {
        if (!stillHere()) return;
        const tempId = --pendingId.current;
        setLoaded((current) => {
          if (!current || current.channel !== target) return current;
          return {
            ...current,
            messages: [
              ...current.messages,
              {
                id: tempId,
                channel: target,
                author: authorName,
                author_type: "agent",
                content: "",
                meta_json: null,
                created_at: new Date().toISOString(),
                thread_id: threadId,
                pending: true,
                status: initialStatus ?? undefined,
              },
            ],
          };
        });

        const streamed = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...body, threadId }),
          signal: abort.signal,
        });
        if (!streamed.ok) {
          const problem = (await streamed.json().catch(() => ({}))) as { error?: string };
          throw new Error(problem.error ?? failure);
        }

        await readSpecialistStream(streamed, (event) => {
          if (!stillHere()) return;
          if (event.type === "error") throw new Error(event.error);
          setLoaded((current) => {
            if (!current || current.channel !== target) return current;
            return {
              ...current,
              messages: withoutDuplicates(
                current.messages.map((message) => {
                  if (message.id !== tempId) return message;
                  if (event.type === "consulted") {
                    return { ...message, meta_json: JSON.stringify({ consulted: event.names }) };
                  }
                  if (event.type === "status") return { ...message, status: event.text };
                  if (event.type === "delta") return { ...message, status: undefined, content: message.content + event.text };
                  if (event.type === "message") return event.message;
                  return message;
                }),
              ),
            };
          });
        });
      };

      for (const agent of specialists) {
        await streamReply(
          agent,
          "/api/specialists",
          { channel: target, agent, content, continued: namedSpecialists.length === 0 },
          "O especialista não conseguiu responder.",
          `${agent} está a escrever…`,
        );
      }
      if (wantsOrchestrator) {
        await streamReply(
          "Orchestrator",
          "/api/orchestrator",
          { channel: target, author, content, continued: !namedOrchestrator },
          "O Orchestrator não conseguiu responder.",
          namedOrchestrator ? null : "A continuar a conversa…",
        );
      }
      if (wantsLeads) {
        await streamReply(
          "Leads",
          "/api/leads",
          { channel: target, author, content, continued: !namedLeads },
          "O Leads não conseguiu pesquisar.",
          "A pesquisar na internet…",
        );
      }
    } catch (cause: unknown) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      if (channelRef.current === target) {
        setLoaded((current) => {
          if (!current || current.channel !== target) return current;
          return { ...current, messages: current.messages.filter((item) => item.id > 0) };
        });
        setSendError(cause instanceof Error ? cause.message : "Não foi possível enviar a mensagem.");
      }
    } finally {
      if (replyAbort.current === abort) {
        setSending(false);
        sendingRef.current = false;
      }
    }
  }

  function renderBody(message: ChatMessage) {
    const consulted = consultedNames(message.meta_json);
    const offer = noteOffer(message.meta_json);
    const quote = quoteCard(message.meta_json);
    const table = leadTable(message.meta_json);
    return (
      <div className={`min-w-0 max-w-[72ch] ${message.author_type === "agent" ? "border-l border-clay-deep pl-4" : ""}`}>
        {consulted.length > 0 ? <p className="mb-1 text-xs text-muted">Consultados: {consulted.join(", ")}</p> : null}
        {message.author_type === "agent" ? (
          message.content ? (
            <AgentMarkdown text={message.content} />
          ) : message.pending && message.status ? (
            <p className="flex items-center gap-2 text-xs text-muted">
              <span className="size-1.5 shrink-0 rounded-full bg-current motion-safe:animate-pulse" aria-hidden="true" />
              {message.status}
            </p>
          ) : null
        ) : (
          <p className="whitespace-pre-wrap text-[15px] leading-6">{message.content}</p>
        )}
        {quote ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border border-line bg-surface px-4 py-3 text-sm">
            <div>
              <p className="font-medium text-ink">
                Orçamento {quote.quoteNumber} · {quote.clientName}
              </p>
              <p className="text-xs text-muted">
                {quote.linesCount} linha(s) · Subtotal s/ IVA:{" "}
                {quote.subtotalEur.toLocaleString("pt-PT", { style: "currency", currency: "EUR" })} · Total c/ IVA:{" "}
                {quote.totalEur.toLocaleString("pt-PT", { style: "currency", currency: "EUR" })}
              </p>
            </div>
            <Link href={`/quotes/${quote.id}`} className="ti-btn ti-btn--sm">
              Abrir Orçamento / PDF
            </Link>
          </div>
        ) : null}
        {table ? (
          <LeadTable rows={table.rows} busy={leadBusy === message.id} onPropose={(ids) => void proposeLeads(message.id, ids)} />
        ) : null}
        {offer?.proposed ? (
          <p className="mt-2 text-sm text-muted">Nota proposta. Está à espera nas Aprovações.</p>
        ) : offer ? (
          <button
            type="button"
            onClick={() => void proposeNote(message, offer)}
            disabled={offerBusy === message.id}
            className="ti-btn mt-2"
          >
            {offerBusy === message.id ? "A propor…" : "Propor uma nota"}
          </button>
        ) : null}
      </div>
    );
  }

  function renderAuthor(message: ChatMessage, stacked: boolean) {
    return (
      <div className={`flex items-baseline gap-2 ${stacked ? "" : "sm:block"}`}>
        <p className="text-sm font-semibold">{message.author}</p>
        {message.author_type === "agent" ? (
          <p className={`ti-eyebrow ${stacked ? "" : "sm:mt-0.5"}`}>{agentDetail(message.author)}</p>
        ) : null}
        <time className={`text-xs text-muted ${stacked ? "" : "sm:mt-0.5 sm:block"}`} dateTime={message.created_at}>
          {formatTime(message.created_at)}
        </time>
      </div>
    );
  }

  const mentionHint = channel === "leads" ? "Menciona @Leads." : "Menciona @Orchestrator ou um especialista.";

  return (
    <div className="flex h-dvh flex-col bg-paper text-ink md:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-line bg-clay text-ink md:w-64 md:border-b-0 md:border-r">
        <div className="flex items-end justify-between gap-4 px-4 pt-4 pb-3 md:block md:px-5 md:pt-6 md:pb-5">
          <div>
            <Image src="/brand/logo.png" alt="Traços Interiores" width={1000} height={246} priority className="h-7 w-auto md:h-8" />
            <p className="ti-eyebrow mt-2 text-ink/75 md:mt-3">Espaço interno</p>
          </div>
          <div className="flex gap-4 md:mt-5 md:block">
            <Link href="/admin" className="block text-sm text-ink underline-offset-4 hover:underline">
              Aprovações
            </Link>
            <button
              type="button"
              onClick={logout}
              className="block text-sm text-ink/80 underline-offset-4 hover:text-ink hover:underline md:mt-1.5"
            >
              Sair{author ? ` (${author})` : ""}
            </button>
          </div>
        </div>

        <nav
          aria-label="Canais e salas"
          className="no-scrollbar flex items-center gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:items-stretch md:gap-0 md:overflow-visible md:px-2"
        >
          <p className="ti-eyebrow hidden px-3 pb-1 text-ink/70 md:block">Canais</p>
          {CHANNELS.map((item) => (
            <ChannelButton key={item.id} selected={item.id === channel} onClick={() => openChannel(item.id)}>
              {item.label}
            </ChannelButton>
          ))}
          <p className="ti-eyebrow shrink-0 px-3 text-ink/70 md:pt-4 md:pb-1">Clientes</p>
          {rooms.map((item) => (
            <ChannelButton key={item.id} selected={item.channel === channel} onClick={() => openChannel(item.channel)}>
              {item.name}
            </ChannelButton>
          ))}
          <button
            type="button"
            aria-expanded={roomFormOpen}
            onClick={() => setRoomFormOpen((open) => !open)}
            className="shrink-0 px-3 py-2 text-left text-sm whitespace-nowrap text-ink/80 underline-offset-4 hover:text-ink hover:underline md:border-l-2 md:border-transparent"
          >
            {roomFormOpen ? "Cancelar" : "+ Nova sala"}
          </button>
        </nav>

        {roomFormOpen ? (
          <NewRoomForm
            onCreated={(created) => {
              setRooms((current) =>
                current.some((item) => item.id === created.id)
                  ? current
                  : [...current, created].sort((left, right) => left.name.localeCompare(right.name, "pt")),
              );
              setRoomFormOpen(false);
              openChannel(created.channel);
            }}
          />
        ) : null}

        <div className="hidden min-h-0 flex-1 flex-col px-2 pb-3 md:flex">
          <p className="ti-eyebrow px-3 pt-4 pb-1 text-ink/70">Agentes</p>
          <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
            {AGENTS.map((agent) => (
              <li key={agent.name}>
                <button
                  type="button"
                  onClick={() => mention(agent.name)}
                  title={`Mencionar @${agent.name}`}
                  className="flex w-full items-baseline justify-between gap-3 px-3 py-1.5 text-left hover:bg-ink/5"
                >
                  <span className="text-sm text-ink">{agent.name}</span>
                  <span className="truncate text-xs text-ink/75">{agent.detail}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Lista de assuntos do canal. Em telemóvel esconde-se quando há uma conversa aberta. */}
      <section className={`min-h-0 min-w-0 flex-1 flex-col ${openThread === null ? "flex" : "hidden md:flex"}`}>
        <header className="border-b border-line px-4 py-3 md:px-8 md:py-5">
          <h1 className="font-display text-xl leading-none md:text-2xl">{title}</h1>
          <p className="mt-1.5 text-sm text-muted">{hint}</p>
        </header>

        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-2 md:px-8">
          {loading ? (
            <p className="py-8 text-sm text-muted">A carregar mensagens…</p>
          ) : roots.length === 0 ? (
            <p className="max-w-md py-8 text-sm leading-6 text-muted">
              {channel === "leads"
                ? "Ainda não há mensagens em #leads. Menciona @Leads, por exemplo: encontra hotéis no Algarve que renovaram recentemente."
                : room
                  ? `Esta sala é só sobre ${room.name}. Escreve aqui o que se passa com o cliente, ou menciona @Orchestrator para ver o histórico e pedir uma proposta.`
                  : `Ainda não há mensagens em ${label}. Menciona @Orchestrator ou um especialista: @Daniel, @Tomás, @Maya, @André, @Inês.`}
            </p>
          ) : (
            <ol>
              {roots.map((message) => {
                const answers = replies.get(message.id) ?? EMPTY_MESSAGES;
                const last = answers[answers.length - 1];
                const selected = openThread === message.id;
                return (
                  <li
                    key={message.id}
                    className={`-mx-3 grid grid-cols-1 gap-1.5 border-b border-line/70 px-3 py-4 sm:grid-cols-[8rem_1fr] sm:gap-4 ${
                      selected ? "bg-surface/70" : ""
                    }`}
                  >
                    {renderAuthor(message, false)}
                    <div className="min-w-0">
                      {renderBody(message)}
                      <button
                        type="button"
                        onClick={() => {
                          setOpenThread(message.id);
                          setSendError(null);
                        }}
                        aria-pressed={selected}
                        className="mt-2 text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
                      >
                        {answers.length === 0 ? (
                          "Responder"
                        ) : (
                          <>
                            <span className="font-semibold text-ink">
                              {answers.length} {answers.length === 1 ? "resposta" : "respostas"}
                            </span>
                            {last ? ` · última de ${last.author} às ${formatTime(last.created_at)}` : ""}
                          </>
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <Composer
          formLabel={`Assunto novo em ${label}`}
          author={author}
          value={draft}
          onChange={setDraft}
          onSubmit={() => void sendMessage("channel")}
          sending={sending}
          placeholder={`Assunto novo em ${label}. ${mentionHint}`}
          textareaRef={composerRef}
          error={openThread === null ? error : null}
          onMention={mention}
        />
      </section>

      {/* Painel da conversa: a mensagem que abriu o assunto e as respostas. */}
      {openThread !== null ? (
        <aside
          aria-label="Conversa"
          className="flex min-h-0 min-w-0 flex-1 flex-col border-line bg-surface/50 md:w-[26rem] md:flex-none md:border-l lg:w-[30rem]"
        >
          <header className="flex items-start justify-between gap-4 border-b border-line px-4 py-3 md:px-6 md:py-5">
            <div className="min-w-0">
              <h2 className="font-display text-base leading-none md:text-lg">Conversa</h2>
              <p className="mt-1.5 truncate text-sm text-muted">
                {threadRoot
                  ? `${label} · aberta por ${threadRoot.author} a ${formatDay(threadRoot.created_at)}`
                  : label}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpenThread(null);
                setSendError(null);
              }}
              className="shrink-0 text-sm text-ink underline-offset-4 hover:underline"
            >
              <span className="md:hidden">Voltar</span>
              <span className="hidden md:inline">Fechar</span>
            </button>
          </header>

          <div ref={threadListRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-2 md:px-6">
            {threadRoot ? (
              <ol>
                <li className="border-b border-line py-4">
                  {renderAuthor(threadRoot, true)}
                  <div className="mt-1.5">{renderBody(threadRoot)}</div>
                </li>
                {threadReplies.map((message) => (
                  <li key={message.id} className="border-b border-line/70 py-4">
                    {renderAuthor(message, true)}
                    <div className="mt-1.5">{renderBody(message)}</div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-8 text-sm text-muted">Esta conversa já não está neste canal.</p>
            )}
          </div>

          <Composer
            formLabel="Responder nesta conversa"
            author={author}
            value={threadDraft}
            onChange={setThreadDraft}
            onSubmit={() => void sendMessage("thread")}
            sending={sending}
            placeholder="Responder nesta conversa. O último agente continua sem ser mencionado."
            textareaRef={threadComposerRef}
            error={error}
            onMention={mention}
            disabled={!threadRoot}
          />
        </aside>
      ) : null}
    </div>
  );
}

function ChannelButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-current={selected ? "page" : undefined}
      onClick={onClick}
      className={`shrink-0 border-b-2 px-3 py-2 text-left text-sm whitespace-nowrap md:border-b-0 md:border-l-2 md:whitespace-normal ${
        selected ? "border-graphite bg-ink/10 font-medium text-ink" : "border-transparent text-ink/80 hover:bg-ink/5 hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function Composer({
  formLabel,
  author,
  value,
  onChange,
  onSubmit,
  sending,
  placeholder,
  textareaRef,
  error,
  onMention,
  disabled = false,
}: {
  formLabel: string;
  author: string | null;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  sending: boolean;
  placeholder: string;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  error: string | null;
  onMention: (name: string) => void;
  disabled?: boolean;
}) {
  return (
    <form
      aria-label={formLabel}
      className="border-t border-line bg-surface/60 px-4 py-3 md:px-6 md:py-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <p className="ti-eyebrow mb-2">A falar como {author ?? "…"}</p>
      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          value={value}
          rows={2}
          aria-label={formLabel}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              onSubmit();
            }
          }}
          className="min-h-16 min-w-0 flex-1 resize-none border border-line bg-surface px-3 py-2 text-[15px] leading-6 disabled:opacity-50"
        />
        <button type="submit" disabled={disabled || sending || !author || value.trim().length === 0} className="ti-btn">
          {sending ? "A pensar…" : "Enviar"}
        </button>
      </div>
      {error ? (
        <p className="ti-alert mt-2 text-sm" role="alert">
          {error}
        </p>
      ) : null}
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto md:hidden">
        {AGENTS.map((agent) => (
          <button
            key={agent.name}
            type="button"
            onClick={() => onMention(agent.name)}
            className="border border-line bg-surface px-3 py-1 text-xs whitespace-nowrap"
          >
            @{agent.name}
          </button>
        ))}
      </div>
    </form>
  );
}

/** Cria uma sala de cliente. O nome pode vir de uma organização do Pipedrive (só leitura). */
function NewRoomForm({ onCreated }: { onCreated: (room: RoomSummary) => void }) {
  const [name, setName] = useState("");
  const [organizations, setOrganizations] = useState<{ id: number; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const term = name.trim();
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/rooms?search=${encodeURIComponent(term)}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) return;
          const data = (await response.json()) as { organizations?: { id: number; name: string }[] };
          setOrganizations(data.organizations ?? []);
        })
        .catch(() => undefined);
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [name]);

  async function create(roomName: string, pipedriveOrgId: number | null) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: roomName, pipedriveOrgId }),
      });
      const data = (await response.json()) as { room?: RoomSummary; error?: string };
      if (!response.ok || !data.room) throw new Error(data.error ?? "Não foi possível criar a sala.");
      onCreated(data.room);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Não foi possível criar a sala.");
    } finally {
      setBusy(false);
    }
  }

  const suggestions = name.trim().length < 2 ? [] : organizations;

  return (
    <form
      aria-label="Nova sala de cliente"
      className="border-t border-line px-4 py-3 md:px-5"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (name.trim().length >= 2) void create(name, null);
      }}
    >
      <label className="block text-xs text-ink/80">
        Nome do cliente
        <input
          value={name}
          autoFocus
          onChange={(event) => setName(event.target.value)}
          placeholder="Procurar no Pipedrive ou escrever"
          className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-sm text-ink"
        />
      </label>
      {suggestions.length > 0 ? (
        <ul className="mt-2 max-h-40 overflow-y-auto border border-line bg-surface">
          {suggestions.map((organization) => (
            <li key={organization.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void create(organization.name, organization.id)}
                className="flex w-full items-baseline justify-between gap-2 px-2 py-1.5 text-left text-sm hover:bg-ink/5 disabled:opacity-50"
              >
                <span className="min-w-0 truncate">{organization.name}</span>
                <span className="ti-eyebrow shrink-0">Pipedrive</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <button type="submit" disabled={busy || name.trim().length < 2} className="ti-btn ti-btn--sm mt-2">
        {busy ? "A criar…" : "Criar sem Pipedrive"}
      </button>
      {error ? (
        <p className="ti-alert mt-2 text-xs" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
