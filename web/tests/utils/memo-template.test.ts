import { describe, expect, test } from "vitest";
import { DEFAULT_MEMO_TEMPLATE_CONTENT, getDefaultMemoTemplateContent, renderMemoTemplateContent } from "@/utils/memo-template";

describe("renderMemoTemplateContent", () => {
  test("replaces date variable with local yyyy-mm-dd", () => {
    const content = "## {{date}}\n\n- [ ] \n\n#work #todo";

    expect(renderMemoTemplateContent(content, new Date(2026, 6, 21))).toBe("## 2026-07-21\n\n- [ ] \n\n#work #todo");
  });

  test("keeps unknown variables unchanged", () => {
    expect(renderMemoTemplateContent("{{date}} {{unknown}}", new Date(2026, 0, 2))).toBe("2026-01-02 {{unknown}}");
  });

  test("uses the selected default template content when one is marked default", () => {
    expect(
      getDefaultMemoTemplateContent([
        { name: "users/demo/memoTemplates/a", title: "普通模板", content: "普通内容", isDefault: false },
        { name: "users/demo/memoTemplates/b", title: "默认模板", content: "默认内容", isDefault: true },
      ]),
    ).toBe("默认内容");
  });

  test("falls back to the built-in template when no saved template is default", () => {
    expect(getDefaultMemoTemplateContent([])).toBe(DEFAULT_MEMO_TEMPLATE_CONTENT);
  });
});
