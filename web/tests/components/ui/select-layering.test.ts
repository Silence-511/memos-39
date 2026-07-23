import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

describe("select layering", () => {
  test("places dropdown z-index on the portal positioner", () => {
    const source = readFileSync(resolve(__dirname, "../../../src/components/ui/select.tsx"), "utf8");

    expect(source).toMatch(/<SelectPrimitive\.Positioner\s+className="isolate z-dropdown outline-none"/);
  });
});
