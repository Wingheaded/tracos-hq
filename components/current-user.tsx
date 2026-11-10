"use client";

import { useEffect, useState } from "react";
import { isUserName, type UserName } from "@/lib/constants";

export function useCurrentUser() {
  const [name, setName] = useState<UserName | null>(null);

  useEffect(() => {
    let cancel = false;
    fetch("/api/session")
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as { name?: string };
        if (!cancel && data.name && isUserName(data.name)) setName(data.name);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);

  return name;
}

export function logout() {
  void fetch("/api/session", { method: "DELETE" }).finally(() => {
    window.location.href = "/login";
  });
}
