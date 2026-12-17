import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminApi } from "./admin-api";

type Listener = (ev: { lengthComputable: boolean; loaded: number; total: number }) => void;

class FakeXhr {
  static last: FakeXhr | undefined;
  method = "";
  url = "";
  headers: Record<string, string> = {};
  withCredentials = false;
  status = 0;
  responseText = "";
  body: FormData | null = null;
  upload = { onprogress: null as Listener | null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  timeout = 0;
  constructor() {
    FakeXhr.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: FormData) {
    this.body = body;
  }
  getResponseHeader() {
    return null;
  }
}

function api() {
  const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ respBody: [{ token: "csrf-1" }] }), { status: 200 }));
  return new AdminApi({ baseUrl: "http://api.test", fetchImpl: fetchImpl as unknown as typeof fetch });
}

afterEach(() => vi.unstubAllGlobals());

// TC-5.3-01
describe("AdminApi.upload", () => {
  beforeEach(() => {
    FakeXhr.last = undefined;
  });

  it("sends the file with the session cookie and CSRF token, reporting progress", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    const progress: number[] = [];
    const file = new File(["abc"], "stage.jpg", { type: "image/jpeg" });
    const pending = api().upload<{ id: number }>("/admin/media", file, (p) => progress.push(p));
    await vi.waitFor(() => expect(FakeXhr.last?.body).toBeInstanceOf(FormData));
    const xhr = FakeXhr.last!;
    expect(xhr.method).toBe("POST");
    expect(xhr.url).toBe("http://api.test/api/v1/admin/media");
    expect(xhr.withCredentials).toBe(true);
    expect(xhr.headers["X-CSRF-TOKEN"]).toBe("csrf-1");
    expect((xhr.body!.get("file") as File).name).toBe("stage.jpg");
    xhr.upload.onprogress!({ lengthComputable: true, loaded: 50, total: 100 });
    xhr.status = 201;
    xhr.responseText = JSON.stringify({ respBody: [{ id: 7 }] });
    xhr.onload!();
    const result = await pending;
    expect(progress).toContain(50);
    expect(progress.at(-1)).toBe(100);
    expect(result).toMatchObject({ ok: true, data: [{ id: 7 }] });
  });

  it("returns the backend's message for a refused file, and a network message when the upload fails", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    const client = api();
    FakeXhr.last = undefined;
    const refused = client.upload("/admin/media", new File(["x"], "a.gif"), () => {});
    await vi.waitFor(() => expect(FakeXhr.last?.body).toBeInstanceOf(FormData));
    FakeXhr.last!.status = 400;
    FakeXhr.last!.responseText = JSON.stringify({ errors: [{ code: "VAL_001", field: "file", message: "Upload a JPEG, PNG or WebP image." }] });
    FakeXhr.last!.onload!();
    expect(await refused).toMatchObject({ ok: false, error: { status: 400, message: "Upload a JPEG, PNG or WebP image." } });

    FakeXhr.last = undefined;
    const broken = client.upload("/admin/media", new File(["x"], "b.jpg"), () => {});
    await vi.waitFor(() => expect(FakeXhr.last?.body?.get("file")).toHaveProperty("name", "b.jpg"));
    FakeXhr.last!.onerror!();
    expect(await broken).toMatchObject({ ok: false, error: { kind: "network" } });
  });
});
