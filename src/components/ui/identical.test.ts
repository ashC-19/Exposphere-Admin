import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// TC-4.3-01 (Q-4.3-2): the admin app copies the web app's UI primitives and tokens instead of sharing a package.
// This test fails as soon as a copy drifts. It needs the workspace layout (exposphere-web next to exposphere-admin);
// in a lone clone of this repo it is skipped, and the copies are then checked in the full workspace.
const adminUi = join(process.cwd(), "src/components/ui");
const webRoot = join(process.cwd(), "../exposphere-web");
const webUi = join(webRoot, "src/components/ui");
const workspace = existsSync(webUi);

const copied = readdirSync(adminUi).filter(
  (name) => /\.(tsx?|ts)$/.test(name) && name !== "index.ts" && name !== "identical.test.ts",
);

describe.skipIf(!workspace)("Copied from the web app", () => {
  it("copies the agreed primitives", () => {
    for (const name of ["Button.tsx", "Container.tsx", "ErrorSummary.tsx", "Heading.tsx", "Icon.tsx", "Select.tsx",
      "Spinner.tsx", "Text.tsx", "TextArea.tsx", "TextField.tsx"]) {
      expect(copied).toContain(name);
    }
  });

  it.each(copied)("%s is identical to the web version", (name) => {
    const web = readFileSync(join(webUi, name), "utf8").replace(/\r\n/g, "\n");
    const admin = readFileSync(join(adminUi, name), "utf8").replace(/\r\n/g, "\n");
    expect(admin).toBe(web);
  });

  it("design tokens are identical to the web version", () => {
    const web = readFileSync(join(webRoot, "src/styles/tokens.css"), "utf8").replace(/\r\n/g, "\n");
    const admin = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8").replace(/\r\n/g, "\n");
    expect(admin).toBe(web);
  });
});
