"use client";

import { AgentMarkdown } from "@/components/agent-markdown";
import { logout, useCurrentUser } from "@/components/current-user";
import { LeadTable } from "@/components/lead-table";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [offerBusy, setOfferBusy] = useState<number | null>(null);
  const [leadBusy, setLeadBusy] = useState<number | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const channelRef = useRef(channel);
  const generation = useRef(0);
  const replyAbort = useRef<AbortController | null>(null);
  const pendingId = useRef(0);

  useEffect(() => {
    channelRef.current = channel;
    return () => {
      replyAbort.current?.abort();
    };
  }, [channel]);

  const active = CHANNELS.find((item) => item.id === channel) ?? CHANNELS[0];
  const showing = loaded?.channel === channel ? loaded : null;
  const messages = showing?.messages ?? EMPTY_MESSAGES;
  const loading = showing === null;
  const error = sendError ?? showing?.error ?? null;

  useEffect(() => {
    const controller = new AbortController();
    const requested = channel;
    const generationAtStart = ++generation.current;

    fetch(`/api/messages?channel=${requested}`, { signal: controller.signal })
      .then(async (response) => {
        const data = (await response.json()) as { messages?: Message[]; error?: string };
        if (!response.ok) throw new Error(data.error ?? "Não foi possível carregar as mensagens.");
        if (generation.current !== generationAtStart) return;
        setLoaded({ channel: requested, messages: data.messages ?? [], error: null });
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        if (generation.current !== generationAtStart) return;
        setLoaded({
          channel: requested,
          messages: [],
          error: cause instanceof Error ? cause.message : "Não foi possível carregar as mensagens.",
        });
      });

    return () => controller.abort();
  }, [channel]);

  useEffect(() => {
    const thread = threadRef.current;
    if (!thread) return;
    thread.scrollTop = thread.scrollHeight;
  }, [messages, channel]);

  function mention(name: string) {
    setDraft((current) => {
      const spacer = current.length === 0 || current.endsWith(" ") ? "" : " ";
      return `${current}${spacer}@${name} `;
    });
    composerRef.current?.focus();
  }

  function openChannel(next: Channel) {
    setSendError(null);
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

  async function sendMessage() {
    const content = draft.trim();
    if (!content || sending) return;
    const target = channel;
    const generationAtStart = ++generation.current;
    replyAbort.current?.abort();
    const abort = new AbortController();
    replyAbort.current = abort;

    setSending(true);
    setSendError(null);
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: target, author, content }),
        signal: abort.signal,
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Não foi possível enviar a mensagem.");

      const listed = await fetch(`/api/messages?channel=${target}`, { signal: abort.signal });
      const payload = (await listed.json()) as { messages?: Message[]; error?: string };
      if (!listed.ok) throw new Error(payload.error ?? "Não foi possível carregar as mensagens.");
      if (channelRef.current !== target || generation.current !== generationAtStart) return;
      setLoaded({ channel: target, messages: payload.messages ?? [], error: null });
      setDraft("");

      const streamReply = async (
        authorName: string,
        url: string,
        body: Record<string, unknown>,
        failure: string,
        initialStatus: string | null,
      ) => {
        if (channelRef.current !== target || generation.current !== generationAtStart) return;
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
                pending: true,
                status: initialStatus ?? undefined,
              },
            ],
          };
        });

        const streamed = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: abort.signal,
        });
        if (!streamed.ok) {
          const problem = (await streamed.json().catch(() => ({}))) as { error?: string };
          throw new Error(problem.error ?? failure);
        }

        await readSpecialistStream(streamed, (event) => {
          if (channelRef.current !== target || generation.current !== generationAtStart) return;
          if (event.type === "error") throw new Error(event.error);
          setLoaded((current) => {
            if (!current || current.channel !== target) return current;
            return {
              ...current,
              messages: current.messages.map((message) => {
                if (message.id !== tempId) return message;
                if (event.type === "consulted") {
                  return { ...message, meta_json: JSON.stringify({ consulted: event.names }) };
                }
                if (event.type === "status") return { ...message, status: event.text };
                if (event.type === "delta") return { ...message, status: undefined, content: message.content + event.text };
                if (event.type === "message") return event.message;
                return message;
              }),
            };
          });
        });
      };

      const namedSpecialists = mentionedSpecialists(content);
      const namedOrchestrator = mentionsOrchestrator(content);
      const namedLeads = target === "leads" && mentionsLeads(content);
      const follow =
        namedSpecialists.length === 0 && !namedOrchestrator && !namedLeads
          ? continuationAgent(payload.messages ?? [], target)
          : null;
      const specialists =
        namedSpecialists.length > 0
          ? namedSpecialists
          : follow && follow !== "Orchestrator" && follow !== "Leads"
            ? [follow]
            : [];

      for (const agent of specialists) {
        await streamReply(
          agent,
          "/api/specialists",
          { channel: target, agent, content, continued: namedSpecialists.length === 0 },
          "O especialista não conseguiu responder.",
          `${agent} está a escrever…`,
        );
      }
      if (namedOrchestrator || follow === "Orchestrator") {
        await streamReply(
          "Orchestrator",
          "/api/orchestrator",
          { channel: target, author, content, continued: !namedOrchestrator },
          "O Orchestrator não conseguiu responder.",
          namedOrchestrator ? null : "A continuar a conversa…",
        );
      }
      if (target === "leads" && (namedLeads || follow === "Leads")) {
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
        composerRef.current?.focus();
      }
    }
  }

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

        <p className="ti-eyebrow hidden px-5 pb-1 text-ink/70 md:block">Canais</p>
        <nav aria-label="Canais" className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:gap-0 md:overflow-visible md:px-2">
          {CHANNELS.map((item) => {
            const selected = item.id === channel;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={selected ? "page" : undefined}
                onClick={() => openChannel(item.id)}
                className={`border-b-2 px-3 py-2 text-left text-sm whitespace-nowrap md:border-b-0 md:border-l-2 ${
                  selected
                    ? "border-graphite bg-ink/10 font-medium text-ink"
                    : "border-transparent text-ink/80 hover:bg-ink/5 hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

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

      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="border-b border-line px-4 py-3 md:px-8 md:py-5">
          <h1 className="font-display text-xl leading-none md:text-2xl">{active.label.replace("#", "")}</h1>
          <p className="mt-1.5 text-sm text-muted">{active.hint}</p>
        </header>

        <div ref={threadRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-2 md:px-8">
          {loading ? (
            <p className="py-8 text-sm text-muted">A carregar mensagens…</p>
          ) : messages.length === 0 ? (
            <p className="max-w-md py-8 text-sm leading-6 text-muted">
              {active.id === "leads"
                ? "Ainda não há mensagens em #leads. Menciona @Leads, por exemplo: encontra hotéis no Algarve que renovaram recentemente."
                : `Ainda não há mensagens em ${active.label}. Menciona @Orchestrator ou um especialista: @Daniel, @Tomás, @Maya, @André, @Inês.`}
            </p>
          ) : (
            <ol>
              {messages.map((message) => {
                const consulted = consultedNames(message.meta_json);
                const offer = noteOffer(message.meta_json);
                const quote = quoteCard(message.meta_json);
                const table = leadTable(message.meta_json);
                return (
                  <li
                    key={message.id}
                    className="grid grid-cols-1 gap-1.5 border-b border-line/70 py-4 sm:grid-cols-[8rem_1fr] sm:gap-4"
                  >
                    <div className="flex items-baseline gap-2 sm:block">
                      <p className="text-sm font-semibold">{message.author}</p>
                      {message.author_type === "agent" ? (
                        <p className="ti-eyebrow sm:mt-0.5">{agentDetail(message.author)}</p>
                      ) : null}
                      <time className="text-xs text-muted sm:mt-0.5 sm:block" dateTime={message.created_at}>
                        {formatTime(message.created_at)}
                      </time>
                    </div>
                    <div className={`min-w-0 max-w-[72ch] ${message.author_type === "agent" ? "border-l border-clay-deep pl-4" : ""}`}>
                      {consulted.length > 0 ? (
                        <p className="mb-1 text-xs text-muted">Consultados: {consulted.join(", ")}</p>
                      ) : null}
                      {message.author_type === "agent" ? (
                        message.content ? (
                          <AgentMarkdown text={message.content} />
                        ) : message.pending && message.status ? (
                          <p className="flex items-center gap-2 text-xs text-muted">
                            <span
                              className="size-1.5 shrink-0 rounded-full bg-current motion-safe:animate-pulse"
                              aria-hidden="true"
                            />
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
                              {quote.linesCount} linha(s) · Subtotal s/ IVA: {quote.subtotalEur.toLocaleString("pt-PT", { style: "currency", currency: "EUR" })} · Total c/ IVA: {quote.totalEur.toLocaleString("pt-PT", { style: "currency", currency: "EUR" })}
                            </p>
                          </div>
                          <Link
                            href={`/quotes/${quote.id}`}
                            className="ti-btn ti-btn--sm"
                          >
                            Abrir Orçamento / PDF
                          </Link>
                        </div>
                      ) : null}
                      {table ? (
                        <LeadTable
                          rows={table.rows}
                          busy={leadBusy === message.id}
                          onPropose={(ids) => void proposeLeads(message.id, ids)}
                        />
                      ) : null}
                      {offer?.proposed ? (
                        <p className="mt-2 text-sm text-muted">Nota proposta. Está à espera nas Aprovações.</p>
                      ) : offer ? (
                        <button
                          type="button"
                          onClick={() => void proposeNote(message, offer)}
                          disabled={offerBusy === message.id}
                          className="mt-2 ti-btn disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
                        >
                          {offerBusy === message.id ? "A propor…" : "Propor uma nota"}
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <form
          className="border-t border-line bg-surface/60 px-4 py-3 md:px-8 md:py-4"
          onSubmit={(event) => {
            event.preventDefault();
            void sendMessage();
          }}
        >
          <p className="ti-eyebrow mb-2">A falar como {author ?? "…"}</p>
          <div className="flex items-end gap-2">
            <textarea
              ref={composerRef}
              value={draft}
              rows={2}
              aria-label={`Mensagem em ${active.label}`}
              placeholder={
                active.id === "leads"
                  ? "Mensagem em #leads. Menciona @Leads."
                  : `Mensagem em ${active.label}. Menciona @Orchestrator ou um especialista.`
              }
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage();
                }
              }}
              className="min-h-16 flex-1 resize-none border border-line bg-surface px-3 py-2 text-[15px] leading-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
            />
            <button
              type="submit"
              disabled={sending || !author || draft.trim().length === 0}
              className="ti-btn disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
            >
              {sending ? "A pensar…" : "Enviar"}
            </button>
          </div>
          {error ? <p className="mt-2 text-sm ti-alert" role="alert">{error}</p> : null}
          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto md:hidden">
            {AGENTS.map((agent) => (
              <button
                key={agent.name}
                type="button"
                onClick={() => mention(agent.name)}
                className="border border-line bg-surface px-3 py-1 text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
              >
                @{agent.name}
              </button>
            ))}
          </div>
        </form>
      </section>
    </div>
  );
}
