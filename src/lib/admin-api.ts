import { getApiBaseUrl } from "./config";

/**
 * Client for the ExpoSphere admin API (4.3). Sends the session cookie with every request
 * (credentials: "include"), adds the CSRF token to every change, fetches a fresh token once when it is out of date,
 * and tells the app when the session has ended or a temporary password must be changed. Never throws for network or
 * server problems: it returns a result the page can show. Messages from the server are shown as they are (they are
 * written for staff and never contain other people's data); anything else gets a safe general message.
 */

export type ApiErrorKind = "network" | "http";

export type AdminApiError = {
  kind: ApiErrorKind;
  status?: number;
  code?: string;
  message: string;
  /** field → message, for forms */
  fieldErrors: Record<string, string>;
  retryAfterSeconds?: number;
};

export type AdminApiResult<T> =
  | { ok: true; status: number; data: T[]; message?: string; headers: Headers }
  | { ok: false; error: AdminApiError };

export type SessionEndReason = "expired";

type Options = {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  onSessionEnded?: (reason: SessionEndReason) => void;
  onPasswordChangeRequired?: () => void;
};

type ErrorItem = { code?: string; field?: string; message?: string };
type Envelope<T> = { respBody?: T[]; message?: string; errors?: ErrorItem[] };

export const MESSAGES = {
  network: "The server could not be reached. Check your connection and try again.",
  server: "Something went wrong on the server. Please try again.",
  notFound: "This item could not be found. It may have been deleted.",
  forbidden: "You do not have permission to do this.",
} as const;

const CSRF_HEADER = "X-CSRF-TOKEN";

export class AdminApi {
  private readonly options: Options;
  private csrfToken: string | null = null;

  constructor(options: Options = {}) {
    this.options = options;
  }

  /** Callbacks are set by the app shell once it has a router. */
  setListeners(listeners: Pick<Options, "onSessionEnded" | "onPasswordChangeRequired">) {
    Object.assign(this.options, listeners);
  }

  get<T>(path: string): Promise<AdminApiResult<T>> {
    return this.request<T>("GET", path);
  }

  async send<T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<AdminApiResult<T>> {
    if (!this.csrfToken && !(await this.refreshCsrf())) {
      return { ok: false, error: { kind: "network", message: MESSAGES.network, fieldErrors: {} } };
    }
    let result = await this.request<T>(method, path, body);
    if (!result.ok && result.error.code === "SEC_419") {
      this.csrfToken = null;
      if (await this.refreshCsrf()) result = await this.request<T>(method, path, body);
    }
    return result;
  }

  /**
   * Uploads one file as multipart `file` (5.3). XMLHttpRequest, because fetch cannot report upload progress;
   * `onProgress` gets 0–100. Same cookie, CSRF and error handling as the other calls.
   */
  async upload<T>(path: string, file: File, onProgress: (percent: number) => void): Promise<AdminApiResult<T>> {
    if (!this.csrfToken && !(await this.refreshCsrf())) {
      return { ok: false, error: { kind: "network", message: MESSAGES.network, fieldErrors: {} } };
    }
    const url = `${this.options.baseUrl ?? getApiBaseUrl()}/api/v1${path}`;
    const token = this.csrfToken;
    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url);
      xhr.withCredentials = true;
      xhr.timeout = 120_000;
      xhr.setRequestHeader("Accept", "application/json");
      if (token) xhr.setRequestHeader(CSRF_HEADER, token);
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) onProgress(Math.round((ev.loaded / ev.total) * 100));
      };
      const networkError = () => resolve({ ok: false, error: { kind: "network", message: MESSAGES.network, fieldErrors: {} } });
      xhr.onerror = networkError;
      xhr.ontimeout = networkError;
      xhr.onload = () => {
        let envelope: Envelope<T> | null = null;
        try {
          envelope = JSON.parse(xhr.responseText) as Envelope<T>;
        } catch {
          envelope = null;
        }
        if (xhr.status >= 200 && xhr.status < 300 && envelope && Array.isArray(envelope.respBody)) {
          onProgress(100);
          resolve({ ok: true, status: xhr.status, data: envelope.respBody, message: envelope.message, headers: new Headers() });
          return;
        }
        if (xhr.status === 401) this.options.onSessionEnded?.("expired");
        if (xhr.status === 403 && envelope?.errors?.[0]?.code === "SEC_419") this.csrfToken = null;
        resolve({ ok: false, error: toError(xhr.status, envelope?.errors ?? []) });
      };
      const form = new FormData();
      form.append("file", file);
      xhr.send(form);
    });
  }

  async signIn<U>(email: string, password: string): Promise<AdminApiResult<{ user: U; csrfToken: string }>> {
    const result = await this.send<{ user: U; csrfToken: string }>("POST", "/auth/login", { email, password });
    if (result.ok && result.data[0]?.csrfToken) this.csrfToken = result.data[0].csrfToken;
    return result;
  }

  async signOut(): Promise<void> {
    await this.send("POST", "/auth/logout");
    this.csrfToken = null;
  }

  private async refreshCsrf(): Promise<boolean> {
    const result = await this.request<{ token: string }>("GET", "/auth/csrf");
    if (result.ok && result.data[0]?.token) {
      this.csrfToken = result.data[0].token;
      return true;
    }
    return false;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<AdminApiResult<T>> {
    if (!path.startsWith("/")) throw new Error(`API path must start with /: ${path}`);
    const { fetchImpl = fetch, timeoutMs = 15_000 } = this.options;
    const url = `${this.options.baseUrl ?? getApiBaseUrl()}/api/v1${path}`;
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (method !== "GET" && this.csrfToken) headers[CSRF_HEADER] = this.csrfToken;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetchImpl(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: "include",
        cache: "no-store",
        signal: controller.signal,
      });
    } catch {
      return { ok: false, error: { kind: "network", message: MESSAGES.network, fieldErrors: {} } };
    } finally {
      clearTimeout(timer);
    }

    let envelope: Envelope<T> | null = null;
    try {
      envelope = (await response.json()) as Envelope<T>;
    } catch {
      envelope = null;
    }

    if (response.ok && envelope && Array.isArray(envelope.respBody)) {
      return { ok: true, status: response.status, data: envelope.respBody, message: envelope.message, headers: response.headers };
    }

    const items = envelope?.errors ?? [];
    const code = items[0]?.code;
    const fieldErrors: Record<string, string> = {};
    for (const item of items) {
      if (item.field && item.message && !(item.field in fieldErrors)) fieldErrors[item.field] = item.message;
    }
    const retry = Number(response.headers.get("Retry-After"));
    const error: AdminApiError = {
      kind: "http",
      status: response.status,
      code,
      message: items[0]?.message ?? fallback(response.status),
      fieldErrors,
      retryAfterSeconds: Number.isFinite(retry) && retry > 0 ? retry : undefined,
    };

    const signInAttempt = path === "/auth/login";
    if (response.status === 401 && !signInAttempt) this.options.onSessionEnded?.("expired");
    if (response.status === 403 && code === "SEC_428") this.options.onPasswordChangeRequired?.();
    return { ok: false, error };
  }
}

function toError(status: number, items: ErrorItem[]): AdminApiError {
  const fieldErrors: Record<string, string> = {};
  for (const item of items) {
    if (item.field && item.message && !(item.field in fieldErrors)) fieldErrors[item.field] = item.message;
  }
  return { kind: "http", status, code: items[0]?.code, message: items[0]?.message ?? fallback(status), fieldErrors };
}

function fallback(status: number): string {
  if (status === 404) return MESSAGES.notFound;
  if (status === 403) return MESSAGES.forbidden;
  return MESSAGES.server;
}

let shared: AdminApi | null = null;

/** The one client the browser app uses (keeps the CSRF token between pages). */
export function adminApi(): AdminApi {
  shared ??= new AdminApi();
  return shared;
}
