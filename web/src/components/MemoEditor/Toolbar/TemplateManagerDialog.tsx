import { create } from "@bufbuild/protobuf";
import { FieldMaskSchema } from "@bufbuild/protobuf/wkt";
import { CheckIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { memoTemplateServiceClient } from "@/connect";
import useCurrentUser from "@/hooks/useCurrentUser";
import { handleError } from "@/lib/error";
import type { MemoTemplate } from "@/types/proto/api/v1/memo_template_service_pb";
import { useTranslate } from "@/utils/i18n";
import { DEFAULT_MEMO_TEMPLATE_CONTENT } from "@/utils/memo-template";

interface TemplateManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface FormState {
  name?: string;
  title: string;
  content: string;
  isDefault?: boolean;
}

const createDefaultFormState = (title: string): FormState => ({
  title,
  content: DEFAULT_MEMO_TEMPLATE_CONTENT,
});

const createBlankFormState = (): FormState => ({
  title: "",
  content: "",
});

const TemplateManagerDialog = ({ open, onOpenChange }: TemplateManagerDialogProps) => {
  const t = useTranslate();
  const currentUser = useCurrentUser();
  const [templates, setTemplates] = useState<MemoTemplate[]>([]);
  const [formState, setFormState] = useState<FormState>(() => createDefaultFormState(t("editor.template-menu.default-template")));
  const [selectedTemplateKey, setSelectedTemplateKey] = useState("default");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const defaultTemplate = templates.find((template) => template.isDefault);
  const isBuiltInDefaultSelected = selectedTemplateKey === "default";
  const isSelectedDefault = isBuiltInDefaultSelected ? !defaultTemplate : Boolean(formState.name && formState.isDefault);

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
    if (open) {
      void loadTemplates();
    }
  }, [loadTemplates, open]);

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (nextOpen && !formState.title && !formState.content) {
      setFormState(createDefaultFormState(t("editor.template-menu.default-template")));
      setSelectedTemplateKey("default");
    }
  };

  const handleSelectDefaultTemplate = () => {
    setFormState(createDefaultFormState(t("editor.template-menu.default-template")));
    setSelectedTemplateKey("default");
  };

  const handleCreateNew = () => {
    setFormState(createBlankFormState());
    setSelectedTemplateKey("new");
  };

  const handleEditTemplate = (template: MemoTemplate) => {
    setFormState({
      name: template.name,
      title: template.title,
      content: template.content,
      isDefault: template.isDefault,
    });
    setSelectedTemplateKey(template.name);
  };

  const handleSaveTemplate = async () => {
    if (!currentUser) {
      toast.error(t("editor.template-menu.login-required"));
      return;
    }
    if (!formState.title.trim() || !formState.content.trim()) {
      toast.error(t("message.fill-all-required-fields"));
      return;
    }

    try {
      setIsSaving(true);
      if (formState.name) {
        await memoTemplateServiceClient.updateMemoTemplate({
          memoTemplate: {
            name: formState.name,
            title: formState.title,
            content: formState.content,
          },
          updateMask: create(FieldMaskSchema, { paths: ["title", "content"] }),
        });
      } else {
        const createdTemplate = await memoTemplateServiceClient.createMemoTemplate({
          parent: currentUser.name,
          memoTemplate: {
            title: formState.title,
            content: formState.content,
          },
        });
        setFormState({
          name: createdTemplate.name,
          title: createdTemplate.title,
          content: createdTemplate.content,
          isDefault: createdTemplate.isDefault,
        });
        setSelectedTemplateKey(createdTemplate.name);
      }
      await loadTemplates();
      toast.success(t("editor.template-menu.template-saved"));
    } catch (error: unknown) {
      handleError(error, toast.error, { context: "Save memo template" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTemplate = async () => {
    if (!formState.name || !window.confirm(t("editor.template-menu.delete-confirm"))) {
      return;
    }

    try {
      setIsDeleting(true);
      await memoTemplateServiceClient.deleteMemoTemplate({ name: formState.name });
      setFormState(createDefaultFormState(t("editor.template-menu.default-template")));
      setSelectedTemplateKey("default");
      await loadTemplates();
      toast.success(t("editor.template-menu.template-deleted"));
    } catch (error: unknown) {
      handleError(error, toast.error, { context: "Delete memo template" });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSetDefaultTemplate = async () => {
    if (!currentUser) {
      toast.error(t("editor.template-menu.login-required"));
      return;
    }

    const targetTemplateName = formState.name ?? defaultTemplate?.name;
    if (!targetTemplateName || isSelectedDefault) {
      return;
    }

    try {
      setIsSaving(true);
      await memoTemplateServiceClient.updateMemoTemplate({
        memoTemplate: {
          name: targetTemplateName,
          isDefault: Boolean(formState.name),
        },
        updateMask: create(FieldMaskSchema, { paths: ["is_default"] }),
      });
      await loadTemplates();
      if (formState.name) {
        setFormState((prev) => ({ ...prev, isDefault: true }));
      }
      toast.success(t("editor.template-menu.default-template-saved"));
    } catch (error: unknown) {
      handleError(error, toast.error, { context: "Set default memo template" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{t("editor.template-menu.manage-templates")}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-[12rem_1fr]">
          <div className="flex min-h-48 flex-col gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleCreateNew}>
              <PlusIcon className="mr-1 h-4 w-4" />
              {t("editor.template-menu.create-template")}
            </Button>
            <div className="flex flex-col gap-1 overflow-y-auto">
              <Button
                type="button"
                variant={selectedTemplateKey === "default" ? "secondary" : "ghost"}
                className="justify-start truncate"
                onClick={handleSelectDefaultTemplate}
              >
                {t("editor.template-menu.default-template")}
                {!defaultTemplate && <CheckIcon className="ml-auto h-4 w-4" />}
              </Button>
              {templates.map((template) => (
                <Button
                  key={template.name}
                  type="button"
                  variant={selectedTemplateKey === template.name ? "secondary" : "ghost"}
                  className="justify-start truncate"
                  onClick={() => handleEditTemplate(template)}
                >
                  {template.title}
                  {template.isDefault && <CheckIcon className="ml-auto h-4 w-4" />}
                </Button>
              ))}
              {!isLoading && templates.length === 0 && (
                <span className="px-2 py-1 text-sm text-muted-foreground">{t("editor.template-menu.no-saved-templates")}</span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="grid gap-2">
              <Label htmlFor="memo-template-title">
                {t("editor.template-menu.title")} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="memo-template-title"
                value={formState.title}
                placeholder={t("editor.template-menu.title-placeholder")}
                onChange={(event) => setFormState((prev) => ({ ...prev, title: event.target.value }))}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="memo-template-content">
                {t("editor.template-menu.content")} <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="memo-template-content"
                className="min-h-56 font-mono text-sm"
                value={formState.content}
                placeholder={t("editor.template-menu.content-placeholder")}
                onChange={(event) => setFormState((prev) => ({ ...prev, content: event.target.value }))}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          {!isSelectedDefault && (formState.name || defaultTemplate) && (
            <Button type="button" variant="outline" disabled={isSaving || isDeleting} onClick={handleSetDefaultTemplate}>
              {formState.name
                ? t("editor.template-menu.set-default-template")
                : t("editor.template-menu.restore-built-in-default-template")}
            </Button>
          )}
          {formState.name && (
            <Button type="button" variant="destructive" disabled={isSaving || isDeleting} onClick={handleDeleteTemplate}>
              <Trash2Icon className="mr-1 h-4 w-4" />
              {t("common.delete")}
            </Button>
          )}
          <Button type="button" variant="ghost" disabled={isSaving || isDeleting} onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="button" disabled={isSaving || isDeleting} onClick={handleSaveTemplate}>
            {formState.name ? t("common.save") : t("common.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TemplateManagerDialog;
