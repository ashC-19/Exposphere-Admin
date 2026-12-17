import { vi } from "vitest";
import type { AdminApi, AdminApiResult } from "@/lib/admin-api";

/** A stand-in for the admin API in component tests: each call answers from the queue for its method and path. */
export type FakeReply = AdminApiResult<unknown> | (() => AdminApiResult<unknown>);

export function ok<T>(data: T[], extra: { message?: string; headers?: Record<string, string> } = {}): AdminApiResult<T> {
  return { ok: true, status: 200, data, message: extra.message, headers: new Headers(extra.headers ?? {}) };
}

export function fail(
  status: number,
  message: string,
  extra: { code?: string; fieldErrors?: Record<string, string>; kind?: "network" | "http" } = {},
): AdminApiResult<never> {
  return {
    ok: false,
    error: { kind: extra.kind ?? "http", status, code: extra.code, message, fieldErrors: extra.fieldErrors ?? {} },
  };
}

export function fakeApi(replies: Record<string, FakeReply[]>) {
  const take = (key: string): AdminApiResult<unknown> => {
    const queue = replies[key];
    if (!queue || queue.length === 0) throw new Error(`No fake reply for ${key}`);
    const next = queue.length > 1 ? queue.shift()! : queue[0];
    return typeof next === "function" ? next() : next;
  };
  const api = {
    get: vi.fn(async (path: string) => take(`GET ${path}`)),
    send: vi.fn(async (method: string, path: string) => take(`${method} ${path}`)),
    signIn: vi.fn(async () => take("POST /auth/login")),
    signOut: vi.fn(async () => {
      take("POST /auth/logout");
    }),
    setListeners: vi.fn(),
    // Uploads answer from "UPLOAD <path> <file name>" (or "UPLOAD <path>"), after reporting 40% and 100%.
    upload: vi.fn(async (path: string, file: File, onProgress: (p: number) => void) => {
      onProgress(40);
      const key = replies[`UPLOAD ${path} ${file.name}`] ? `UPLOAD ${path} ${file.name}` : `UPLOAD ${path}`;
      const result = take(key);
      if (result.ok) onProgress(100);
      return result;
    }),
  };
  return api as typeof api & AdminApi;
}
