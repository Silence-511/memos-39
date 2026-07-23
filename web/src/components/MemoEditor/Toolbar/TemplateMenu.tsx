import { FileTextIcon, LoaderIcon, PencilIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { memoTemplateServiceClient } from "@/connect";
import useCurrentUser from "@/hooks/useCurrentUser";
import { handleError } from "@/lib/error";
import type { MemoTemplate } from "@/types/proto/api/v1/memo_template_service_pb";
import { useTranslate } from "@/utils/i18n";
import { DEFAULT_MEMO_TEMPLATE_CONTENT, renderMemoTemplateContent } from "@/utils/memo-template";

interface TemplateMenuProps {
  onInsertMarkdown: (markdown: string) => void;
  onManageTemplates: () => void;
}

const TemplateMenu = ({ onInsertMarkdown, onManageTemplates }: TemplateMenuProps) => {
  const t = useTranslate();
  const currentUser = useCurrentUser();
  const [templates, setTemplates] = useState<MemoTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadTemplates = useCallback(async () => {
    if (!currentUser) {
      setTemplates([]);
      return;
    }

    try {
      setIsLoading(true);
      const response = await memoTemplateServiceClient.listMemoTemplates({ parent: currentUser.name });
      setTemplates(response.memoTemplates);
    } catch (error: unknown) {
      handleError(error, toast.error, { context: "List memo templates" });
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  const handleInsertTemplate = (content: string) => {
    onInsertMarkdown(renderMemoTemplateContent(content));
  };

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <FileTextIcon className="w-4 h-4" />
        {t("editor.template-menu.template")}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("editor.template-menu.insert-template")}</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => handleInsertTemplate(DEFAULT_MEMO_TEMPLATE_CONTENT)}>
            <FileTextIcon className="w-4 h-4" />
            {t("editor.template-menu.default-template")}
          </DropdownMenuItem>
          {isLoading ? (
            <DropdownMenuItem disabled>
              <LoaderIcon className="w-4 h-4 animate-spin" />
              {t("editor.template-menu.loading")}
            </DropdownMenuItem>
          ) : templates.length > 0 ? (
            templates.map((template) => (
              <DropdownMenuItem key={template.name} onClick={() => handleInsertTemplate(template.content)}>
                <FileTextIcon className="w-4 h-4" />
                <span className="max-w-40 truncate">{template.title}</span>
              </DropdownMenuItem>
            ))
          ) : (
            <DropdownMenuItem disabled>{t("editor.template-menu.no-saved-templates")}</DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onManageTemplates}>
          <PencilIcon className="w-4 h-4" />
          {t("editor.template-menu.manage-templates")}
        </DropdownMenuItem>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
};

export default TemplateMenu;
