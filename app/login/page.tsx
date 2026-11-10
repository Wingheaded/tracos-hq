"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { USERS, isUserName, type UserName } from "@/lib/constants";

function destination() {
  const next = new URLSearchParams(window.location.search).get("next") ?? "/";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export default function LoginPage() {
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [name, setName] = useState<UserName>("José");
  const [password, setPassword] = useState("");
  const [passwords, setPasswords] = useState<Record<UserName, string>>({
    Paulo: "",
    Nelson: "",
    João: "",
    Joana: "",
    Célia: "",
    José: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/session")
      .then(async (response) => {
        const data = (await response.json()) as { name?: string; needsSetup?: boolean };
        if (response.ok && isUserName(data.name ?? "")) {
          window.location.replace(destination());
          return;
        }
        setNeedsSetup(data.needsSetup === true);
      })
      .catch(() => setNeedsSetup(false));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(needsSetup ? { setup: true, passwords, enterAs: name } : { name, password }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Não foi possível entrar.");
      window.location.assign(destination());
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Não foi possível entrar.");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <Image src="/brand/logo.png" alt="Traços Interiores" width={1000} height={246} priority className="h-10 w-auto self-start" />
      <p className="ti-eyebrow mt-3">Espaço interno</p>
      <h1 className="font-display mt-10 text-xl">{needsSetup ? "Primeira entrada" : "Entrar"}</h1>
      {needsSetup === null ? <p className="mt-6 text-sm text-muted">A carregar…</p> : null}
      {needsSetup === true ? (
        <form onSubmit={(event) => void submit(event)} className="mt-6 grid gap-3">
          <p className="text-sm leading-6 text-muted">
            Define uma palavra-passe para cada pessoa. Pelo menos 8 caracteres. Depois cada um entra com o seu nome.
          </p>
          {USERS.map((user) => (
            <label key={user} className="text-sm text-muted">
              {user}
              <input
                type="text"
                autoComplete="off"
                required
                minLength={8}
                value={passwords[user]}
                onChange={(event) => setPasswords((current) => ({ ...current, [user]: event.target.value }))}
                className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
              />
            </label>
          ))}
          <label className="text-sm text-muted">
            Entrar agora como
            <select
              value={name}
              onChange={(event) => setName(event.target.value as UserName)}
              className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
            >
              {USERS.map((user) => (
                <option key={user} value={user}>
                  {user}
                </option>
              ))}
            </select>
          </label>
          {error ? <p className="text-sm ti-alert" role="alert">{error}</p> : null}
          <button
            type="submit"
            disabled={busy}
            className="ti-btn disabled:opacity-50"
          >
            {busy ? "A guardar…" : "Guardar e entrar"}
          </button>
        </form>
      ) : null}
      {needsSetup === false ? (
        <form onSubmit={(event) => void submit(event)} className="mt-6 grid gap-3">
          <label className="text-sm text-muted">
            Nome
            <select
              value={name}
              onChange={(event) => setName(event.target.value as UserName)}
              className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
            >
              {USERS.map((user) => (
                <option key={user} value={user}>
                  {user}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-muted">
            Palavra-passe
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full border border-line bg-surface px-2 py-1.5 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-graphite"
            />
          </label>
          {error ? <p className="text-sm ti-alert" role="alert">{error}</p> : null}
          <button
            type="submit"
            disabled={busy}
            className="ti-btn disabled:opacity-50"
          >
            {busy ? "A entrar…" : "Entrar"}
          </button>
        </form>
      ) : null}
    </main>
  );
}
