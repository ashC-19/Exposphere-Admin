"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminApiResult } from "./admin-api";

export type DataState<T> =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: T[]; headers: Headers };

type Settled<T> = { tag: string; state: Exclude<DataState<T>, { kind: "loading" }> };

/**
 * Loads data for a view and tracks loading / error / ready (TC-4.3-07). `key` reloads when it changes (filters);
 * `reload()` retries. Loading is derived: the view is loading until a result for the current request arrives.
 * A 401 is handled by the API client (sign-in), so it stays "loading" here.
 */
export function useApiData<T>(load: () => Promise<AdminApiResult<T>>, key: string) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const tag = `${key}#${attempt}`;

  useEffect(() => {
    let active = true;
    load().then((result) => {
      if (!active) return;
      if (result.ok) setSettled({ tag, state: { kind: "ready", data: result.data, headers: result.headers } });
      else if (result.error.status !== 401) setSettled({ tag, state: { kind: "error", message: result.error.message } });
    });
    return () => {
      active = false;
    };
    // `load` is recreated on every render; the tag says when the request really changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tag]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const state: DataState<T> = settled && settled.tag === tag ? settled.state : { kind: "loading" };
  return { state, reload };
}
