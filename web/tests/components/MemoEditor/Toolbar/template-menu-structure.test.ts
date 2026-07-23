import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

describe("TemplateMenu structure", () => {
  test("wraps dropdown labels in a menu group", () => {
    const source = readFileSync(resolve(__dirname, "../../../../src/components/MemoEditor/Toolbar/TemplateMenu.tsx"), "utf8");

    expect(source).toContain("DropdownMenuLabel");
    expect(source).toContain("DropdownMenuGroup");
  });
});
