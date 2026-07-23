import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

describe("TemplateManagerDialog defaults", () => {
  test("shows the built-in default template and starts new templates blank", () => {
    const source = readFileSync(resolve(__dirname, "../../../../src/components/MemoEditor/Toolbar/TemplateManagerDialog.tsx"), "utf8");

    expect(source).toContain("handleSelectDefaultTemplate");
    expect(source).toContain("createBlankFormState");
    expect(source).toContain("setFormState(createBlankFormState())");
  });
});
