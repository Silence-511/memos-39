import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

describe("template manager dialog lifecycle", () => {
  test("keeps the dialog outside dropdown content so menu close does not unmount it", () => {
    const templateMenuSource = readFileSync(resolve(__dirname, "../../../../src/components/MemoEditor/Toolbar/TemplateMenu.tsx"), "utf8");
    const insertMenuSource = readFileSync(resolve(__dirname, "../../../../src/components/MemoEditor/Toolbar/InsertMenu.tsx"), "utf8");

    expect(templateMenuSource).not.toContain("<Dialog ");
    expect(insertMenuSource).toContain("<TemplateManagerDialog");
  });
});
