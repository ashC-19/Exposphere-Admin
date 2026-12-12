import { describe, expect, it } from "vitest";
import { ConfigError, getApiBaseUrl } from "./config";

/** Sub-module 1.6: API base URL from the environment (TC-1.6-06, 07). */
describe("getApiBaseUrl", () => {
  it("reads the configured URL", () => {
    expect(getApiBaseUrl("http://x:1")).toBe("http://x:1");
  });

  it("removes trailing slashes", () => {
    expect(getApiBaseUrl("https://api.example.com//")).toBe("https://api.example.com");
  });

  it.each([undefined, "", "   ", "localhost:8080", "ftp://files.example.com", "not a url"])(
    "rejects %j with a clear message",
    (value) => {
      expect(() => getApiBaseUrl(value)).toThrow(ConfigError);
      expect(() => getApiBaseUrl(value)).toThrow("NEXT_PUBLIC_API_BASE_URL is not set or invalid");
    },
  );
});
