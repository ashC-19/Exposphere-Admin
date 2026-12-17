import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminApi } from "./admin-api";

type Call = { url: string; init: RequestInit };

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}

function setup(responses: Response[]) {
  const calls: Call[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const next = responses.shift();
    if (!next) throw new Error("no response queued");
    return next;
  });
  const onSessionEnded = vi.fn();
  const onPasswordChangeRequired = vi.fn();
  const api = new AdminApi({
    baseUrl: "http://localhost:8080",
    fetchImpl: fetchImpl as unknown as typeof fetch,
    onSessionEnded,
    onPasswordChangeRequired,
  });
  return { api, calls, onSessionEnded, onPasswordChangeRequired };
}

const csrf = () => json(200, { respBody: [{ token: "tok-1", headerName: "X-CSRF-TOKEN" }] });
const error = (status: number, code: string, message: string, field?: string) =>
  json(status, { respBody: [], errors: [{ code, message, ...(field ? { field } : {}) }] });

describe("AdminApi", () => {
  beforeEach(() => vi.useRealTimers());

  it("sends the session cookie with every request and reads the envelope", async () => {
    const { api, calls } = setup([json(200, { respBody: [{ id: 1 }], message: "ok" }, { "X-Total-Elements": "1" })]);
    const result = await api.get<{ id: number }>("/admin/enquiries?status=NEW");
    expect(calls[0].url).toBe("http://localhost:8080/api/v1/admin/enquiries?status=NEW");
    expect(calls[0].init.credentials).toBe("include");
    expect(calls[0].init.method).toBe("GET");
    expect(result.ok && result.data).toEqual([{ id: 1 }]);
    expect(result.ok && result.headers.get("X-Total-Elements")).toBe("1");
  });

  it("fetches a CSRF token once and sends it on changes", async () => {
    const { api, calls } = setup([csrf(), json(200, { respBody: [] }), json(201, { respBody: [] })]);
    await api.send("POST", "/admin/enquiries/EXP-2612-ABCDEF/notes", { body: "hi" });
    await api.send("PATCH", "/admin/enquiries/EXP-2612-ABCDEF/status", { status: "SPAM", version: 1 });
    expect(calls.map((c) => c.url)).toEqual([
      "http://localhost:8080/api/v1/auth/csrf",
      "http://localhost:8080/api/v1/admin/enquiries/EXP-2612-ABCDEF/notes",
      "http://localhost:8080/api/v1/admin/enquiries/EXP-2612-ABCDEF/status",
    ]);
    const headers = new Headers(calls[2].init.headers);
    expect(headers.get("X-CSRF-TOKEN")).toBe("tok-1");
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(calls[2].init.body).toBe(JSON.stringify({ status: "SPAM", version: 1 }));
  });

  it("gets a fresh token and retries once when the token is out of date", async () => {
    const { api, calls } = setup([
      csrf(),
      error(403, "SEC_419", "Your security token is missing or out of date."),
      json(200, { respBody: [{ token: "tok-2", headerName: "X-CSRF-TOKEN" }] }),
      json(200, { respBody: [] }),
    ]);
    const result = await api.send("POST", "/auth/logout");
    expect(result.ok).toBe(true);
    expect(new Headers(calls[3].init.headers).get("X-CSRF-TOKEN")).toBe("tok-2");
  });

  it("keeps the token returned by sign-in", async () => {
    const { api, calls } = setup([
      csrf(),
      json(200, { respBody: [{ user: { id: 1 }, csrfToken: "after-login" }] }),
      json(200, { respBody: [] }),
    ]);
    await api.signIn("a@example.com", "pw");
    await api.send("POST", "/auth/logout");
    expect(new Headers(calls[2].init.headers).get("X-CSRF-TOKEN")).toBe("after-login");
  });

  it("reports an ended session, except for a failed sign-in", async () => {
    const { api, onSessionEnded } = setup([
      error(401, "SEC_440", "Your session has expired. Please sign in again."),
      csrf(),
      error(401, "SEC_401", "The email or password is not correct."),
    ]);
    const result = await api.get("/admin/enquiries");
    expect(result.ok).toBe(false);
    expect(onSessionEnded).toHaveBeenCalledWith("expired");
    await api.signIn("a@example.com", "wrong");
    expect(onSessionEnded).toHaveBeenCalledTimes(1);
  });

  it("reports a required password change", async () => {
    const { api, onPasswordChangeRequired } = setup([
      error(403, "SEC_428", "Change your temporary password before continuing."),
    ]);
    await api.get("/admin/enquiries");
    expect(onPasswordChangeRequired).toHaveBeenCalled();
  });

  it("returns the server's message and field errors, and Retry-After", async () => {
    const { api } = setup([
      csrf(),
      json(429, { respBody: [], errors: [{ code: "REQ_429", message: "Too many sign-in attempts." }] }, {
        "Retry-After": "600",
      }),
      json(400, {
        respBody: [],
        errors: [
          { code: "VAL_001", field: "email", message: "Enter your email address." },
          { code: "VAL_001", field: "password", message: "Enter your password." },
        ],
      }),
    ]);
    const limited = await api.signIn("a@example.com", "pw");
    expect(!limited.ok && limited.error.message).toBe("Too many sign-in attempts.");
    expect(!limited.ok && limited.error.retryAfterSeconds).toBe(600);
    const invalid = await api.signIn("", "");
    expect(!invalid.ok && invalid.error.fieldErrors).toEqual({
      email: "Enter your email address.",
      password: "Enter your password.",
    });
  });

  it("turns network failures and unreadable answers into safe messages", async () => {
    const { api } = setup([new Response("<html>", { status: 502 })]);
    const result = await api.get("/admin/enquiries");
    expect(!result.ok && result.error.message).toBe("Something went wrong on the server. Please try again.");

    const offline = new AdminApi({
      baseUrl: "http://localhost:8080",
      fetchImpl: (async () => {
        throw new TypeError("Failed to fetch");
      }) as unknown as typeof fetch,
    });
    const down = await offline.get("/admin/enquiries");
    expect(!down.ok && down.error.kind).toBe("network");
    expect(!down.ok && down.error.message).toBe(
      "The server could not be reached. Check your connection and try again.",
    );
  });

  it("refuses paths that do not start with /", async () => {
    const { api } = setup([]);
    await expect(api.get("admin/enquiries")).rejects.toThrow();
  });
});
