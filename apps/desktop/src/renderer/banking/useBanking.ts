import { useCallback, useEffect, useRef, useState } from "react";
import type { BankingCommand, BankingQuery } from "@myrith/banking";
import { DEMO_BANKING_PROFILE } from "../../shared/banking-api";
import type { BankingView } from "../../shared/banking-view";
import { useOptionalVault } from "../vault/Vault";
import { businessToday } from "./format";
export function useBanking() {
  const vault = useOptionalVault(),
    status = vault?.status,
    api = window.myrith?.banking;
  const personal = status?.workspace === "personal";
  const epoch = status?.epoch ?? 0,
    profileId = personal ? (status?.profile?.id ?? "") : DEMO_BANKING_PROFILE;
  const [asOf, setAsOf] = useState(businessToday),
    [scope, setScope] = useState<"TRACKED" | "CLOSED" | "ALL">("TRACKED");
  const [view, setView] = useState<BankingView | null>(null),
    [detail, setDetail] = useState<BankingView | null>(null),
    [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [refresh, setRefresh] = useState(0);
  const alive = useRef(true),
    generation = useRef(0),
    mutating = useRef(false),
    selectedRef = useRef(selected);
  selectedRef.current = selected;
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = useCallback(<T>(task: () => Promise<T>): Promise<T> => {
    const next = queue.current.catch(() => undefined).then(task);
    queue.current = next;
    return next;
  }, []);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      generation.current++;
    };
  }, []);
  const query = useCallback(
    async (input: BankingQuery) => {
      if (!api)
        throw new Error(
          "The local Banking runtime is unavailable. Open the desktop application.",
        );
      const reply = await enqueue(() =>
        api.query({ session: { profileId, epoch }, input }),
      );
      if (!reply.ok) throw new Error(reply.error.message);
      return reply.data;
    },
    [api, profileId, epoch, enqueue],
  );
  useEffect(() => {
    const id = ++generation.current;
    setLoading(true);
    setError("");
    setView(null);
    setDetail(null);
    void query({ type: "overview", asOf, scope, pageSize: 25, cursor: null })
      .then((data) => {
        if (alive.current && id === generation.current) setView(data);
      })
      .catch((error: unknown) => {
        if (alive.current && id === generation.current)
          setError(
            error instanceof Error
              ? error.message
              : "Banking could not load. Try again.",
          );
      })
      .finally(() => {
        if (alive.current && id === generation.current) setLoading(false);
      });
    return () => {
      generation.current++;
    };
  }, [query, asOf, scope, refresh]);
  useEffect(() => {
    if (!selected) {
      setDetail(null);
      return;
    }
    let current = true;
    setDetail(null);
    void query({ type: "account", accountId: selected, asOf })
      .then((data) => {
        if (current && alive.current) setDetail(data);
      })
      .catch((error: unknown) => {
        if (current && alive.current)
          setError(
            error instanceof Error
              ? error.message
              : "Account details could not load.",
          );
      });
    return () => {
      current = false;
    };
  }, [selected, query, asOf, refresh]);
  const save = useCallback(
    async (input: BankingCommand) => {
      if (!api || mutating.current) return false;
      mutating.current = true;
      setBusy(true);
      setError("");
      try {
        const reply = await enqueue(() =>
          api.command({ session: { profileId, epoch }, input }),
        );
        if (!alive.current) return false;
        if (!reply.ok) {
          setError(reply.error.message);
          return false;
        }
        setRefresh((x) => x + 1);
        return true;
      } catch {
        if (alive.current)
          setError(
            "The change could not be confirmed. Retry with the same reviewed request.",
          );
        return false;
      } finally {
        mutating.current = false;
        if (alive.current) setBusy(false);
      }
    },
    [api, profileId, epoch, enqueue],
  );
  async function more() {
    if (!view?.nextCursor) return;
    try {
      const next = await query({
        type: "overview",
        asOf,
        scope,
        pageSize: 25,
        cursor: view.nextCursor,
      });
      if (alive.current)
        setView((old) =>
          old
            ? { ...next, accounts: [...old.accounts, ...next.accounts] }
            : next,
        );
    } catch {
      setError("More accounts could not load. Try again.");
    }
  }
  async function pageDetails(
    type: "history" | "contributions" | "schedule",
    cursor: string | null,
  ) {
    if (!selected) return;
    const selectedId = selected;
    try {
      const next = await query({
        type,
        accountId: selected,
        asOf,
        pageSize: 25,
        cursor,
      });
      if (alive.current && selectedRef.current === selectedId)
        setDetail((old) =>
          old
            ? {
                ...old,
                ...(type === "history"
                  ? { history: next.history }
                  : type === "contributions"
                    ? { contributions: next.contributions }
                    : { schedule: next.schedule }),
                nextCursor: next.nextCursor,
              }
            : next,
        );
    } catch {
      setError("The next page could not load. Try again.");
    }
  }
  return {
    personal,
    asOf,
    setAsOf,
    scope,
    setScope,
    view,
    detail,
    selected,
    setSelected,
    error,
    busy,
    loading,
    save,
    more,
    pageDetails,
    retry: () => setRefresh((x) => x + 1),
  };
}
