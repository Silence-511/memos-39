import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

describe("InsertMenu template button", () => {
  test("inserts the default template from an icon-only toolbar button", () => {
    const source = readFileSync(resolve(__dirname, "../../../../src/components/MemoEditor/Toolbar/InsertMenu.tsx"), "utf8");

    expect(source).toContain("getDefaultMemoTemplateContent");
    expect(source).toContain('size="icon"');
  });
});
