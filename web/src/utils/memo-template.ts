import type { MemoTemplate } from "@/types/proto/api/v1/memo_template_service_pb";

export const DEFAULT_MEMO_TEMPLATE_CONTENT = "## {{date}}\n\n- [ ] \n\n#work #todo";

const formatLocalDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const renderMemoTemplateContent = (content: string, now = new Date()) => {
  return content.replaceAll("{{date}}", formatLocalDate(now));
};

export const getDefaultMemoTemplateContent = (templates: MemoTemplate[]) => {
  return templates.find((template) => template.isDefault)?.content ?? DEFAULT_MEMO_TEMPLATE_CONTENT;
};
