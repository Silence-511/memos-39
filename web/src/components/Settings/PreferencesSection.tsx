import { create } from "@bufbuild/protobuf";
import { ImageIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { attachmentServiceClient } from "@/connect";
import { useAuth } from "@/contexts/AuthContext";
import { useUpdateUserGeneralSetting } from "@/hooks/useUserQueries";
import { handleError } from "@/lib/error";
import { AttachmentSchema } from "@/types/proto/api/v1/attachment_service_pb";
import { Visibility } from "@/types/proto/api/v1/memo_service_pb";
import {
  UserSetting_GeneralSetting,
  UserSetting_GeneralSettingSchema,
  UserSetting_WallpaperSetting,
  UserSetting_WallpaperSettingSchema,
} from "@/types/proto/api/v1/user_service_pb";
import { getAttachmentUrl } from "@/utils/attachment";
import { loadLocale, useTranslate } from "@/utils/i18n";
import { convertVisibilityFromString, convertVisibilityToString } from "@/utils/memo";
import { loadTheme } from "@/utils/theme";
import {
  convertWallpaperFitFromProto,
  convertWallpaperFitToProto,
  DEFAULT_WALLPAPER_BLUR,
  DEFAULT_WALLPAPER_FIT,
  DEFAULT_WALLPAPER_OPACITY,
  type WallpaperFitValue,
} from "@/utils/wallpaper";
import LocaleSelect from "../LocaleSelect";
import ThemeSelect from "../ThemeSelect";
import VisibilityIcon from "../VisibilityIcon";
import SettingGroup from "./SettingGroup";
import { SettingList, SettingListItem } from "./SettingList";
import SettingSection from "./SettingSection";

const PreferencesSection = () => {
  const t = useTranslate();
  const { currentUser, userGeneralSetting: generalSetting, refetchSettings } = useAuth();
  const { mutate: updateUserGeneralSetting } = useUpdateUserGeneralSetting(currentUser?.name);
  const wallpaperFileInputRef = useRef<HTMLInputElement>(null);
  const [wallpaperUrl, setWallpaperUrl] = useState("");
  const [isUploadingWallpaper, setIsUploadingWallpaper] = useState(false);

  const handleLocaleSelectChange = (locale: Locale) => {
    // Apply locale immediately for instant UI feedback and persist to localStorage
    loadLocale(locale);
    // Persist to user settings
    updateUserGeneralSetting(
      { generalSetting: { locale }, updateMask: ["locale"] },
      {
        onSuccess: () => {
          refetchSettings();
        },
      },
    );
  };

  const visibilityOptions = useMemo(
    () =>
      [Visibility.PRIVATE, Visibility.PROTECTED, Visibility.PUBLIC].map((v) => {
        const value = convertVisibilityToString(v);
        return { value, label: t(`memo.visibility.${value.toLowerCase() as Lowercase<typeof value>}`) };
      }),
    [t],
  );

  const handleDefaultMemoVisibilityChanged = (value: string) => {
    updateUserGeneralSetting(
      { generalSetting: { memoVisibility: value }, updateMask: ["memo_visibility"] },
      {
        onSuccess: () => {
          refetchSettings();
        },
      },
    );
  };

  const handleThemeChange = (theme: string) => {
    // Apply theme immediately for instant UI feedback
    loadTheme(theme);
    // Persist to user settings
    updateUserGeneralSetting(
      { generalSetting: { theme }, updateMask: ["theme"] },
      {
        onSuccess: () => {
          refetchSettings();
        },
      },
    );
  };

  // Provide default values if setting is not loaded yet
  const setting: UserSetting_GeneralSetting =
    generalSetting ||
    create(UserSetting_GeneralSettingSchema, {
      locale: "en",
      memoVisibility: "PRIVATE",
      theme: "system",
    });
  const wallpaper =
    setting.wallpaper ||
    create(UserSetting_WallpaperSettingSchema, {
      opacity: DEFAULT_WALLPAPER_OPACITY,
      blur: DEFAULT_WALLPAPER_BLUR,
      fit: convertWallpaperFitToProto(DEFAULT_WALLPAPER_FIT),
    });
  const wallpaperFit = convertWallpaperFitFromProto(wallpaper.fit);
  const wallpaperFitOptions = useMemo(
    () => [
      { value: "cover", label: t("setting.preference.wallpaper-fit-cover") },
      { value: "contain", label: t("setting.preference.wallpaper-fit-contain") },
      { value: "repeat", label: t("setting.preference.wallpaper-fit-repeat") },
    ],
    [t],
  );

  useEffect(() => {
    setWallpaperUrl(wallpaper.url);
  }, [wallpaper.url]);

  const saveWallpaper = (nextWallpaper: Partial<UserSetting_WallpaperSetting>) => {
    updateUserGeneralSetting(
      {
        generalSetting: {
          wallpaper: create(UserSetting_WallpaperSettingSchema, {
            url: nextWallpaper.url ?? wallpaper.url,
            opacity: nextWallpaper.opacity ?? (wallpaper.opacity || DEFAULT_WALLPAPER_OPACITY),
            blur: nextWallpaper.blur ?? (wallpaper.blur || DEFAULT_WALLPAPER_BLUR),
            fit: nextWallpaper.fit ?? (wallpaper.fit || convertWallpaperFitToProto(DEFAULT_WALLPAPER_FIT)),
            enabled: nextWallpaper.enabled ?? wallpaper.enabled,
          }),
        },
        updateMask: ["wallpaper"],
      },
      {
        onSuccess: () => {
          refetchSettings();
        },
      },
    );
  };

  const handleWallpaperUrlChange = () => {
    const nextUrl = wallpaperUrl.trim();
    saveWallpaper({ url: nextUrl, enabled: Boolean(nextUrl) });
  };

  const handleWallpaperUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setIsUploadingWallpaper(true);
      const attachment = await attachmentServiceClient.createAttachment({
        attachment: create(AttachmentSchema, {
          filename: file.name,
          size: BigInt(file.size),
          type: file.type,
          content: new Uint8Array(await file.arrayBuffer()),
        }),
      });
      const nextUrl = getAttachmentUrl(attachment);
      setWallpaperUrl(nextUrl);
      saveWallpaper({ url: nextUrl, enabled: true });
    } catch (error: unknown) {
      handleError(error, toast.error, { context: "Upload wallpaper" });
    } finally {
      setIsUploadingWallpaper(false);
      event.target.value = "";
    }
  };

  const handleWallpaperOpacityChange = (value: string) => {
    saveWallpaper({ opacity: Number(value), enabled: Boolean(wallpaper.url) });
  };

  const handleWallpaperBlurChange = (value: string) => {
    saveWallpaper({ blur: Number(value), enabled: Boolean(wallpaper.url) });
  };

  const handleWallpaperFitChange = (value: string) => {
    saveWallpaper({ fit: convertWallpaperFitToProto(value as WallpaperFitValue), enabled: Boolean(wallpaper.url) });
  };

  const handleClearWallpaper = () => {
    setWallpaperUrl("");
    saveWallpaper({ url: "", enabled: false });
  };

  return (
    <SettingSection title={t("setting.preference.label")}>
      <SettingGroup title={t("setting.preference.appearance-title")} description={t("setting.preference.appearance-description")}>
        <SettingList>
          <SettingListItem label={t("common.language")} description={t("setting.preference.language-description")}>
            <LocaleSelect value={setting.locale} onChange={handleLocaleSelectChange} />
          </SettingListItem>

          <SettingListItem label={t("setting.preference.theme")} description={t("setting.preference.theme-description")}>
            <ThemeSelect value={setting.theme} onValueChange={handleThemeChange} />
          </SettingListItem>

          <SettingListItem label={t("setting.preference.wallpaper")} description={t("setting.preference.wallpaper-description")} vertical>
            <div className="grid w-full gap-3">
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row">
                <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-md border border-border bg-muted sm:w-48">
                  {wallpaper.url ? (
                    <img src={wallpaper.url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <ImageIcon className="size-8 text-muted-foreground" />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex gap-2">
                    <Input
                      value={wallpaperUrl}
                      placeholder={t("setting.preference.wallpaper-url-placeholder")}
                      onChange={(event) => setWallpaperUrl(event.target.value)}
                      onBlur={handleWallpaperUrlChange}
                    />
                    <Button type="button" variant="outline" onClick={handleWallpaperUrlChange}>
                      {t("common.save")}
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isUploadingWallpaper}
                      onClick={() => wallpaperFileInputRef.current?.click()}
                    >
                      <UploadIcon className="size-4" />
                      {t("setting.preference.upload-wallpaper")}
                    </Button>
                    <Button type="button" variant="ghost" disabled={!wallpaper.url} onClick={handleClearWallpaper}>
                      <Trash2Icon className="size-4" />
                      {t("setting.preference.clear-wallpaper")}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-1 text-xs text-muted-foreground">
                  <span>{t("setting.preference.wallpaper-opacity")}</span>
                  <Input
                    type="range"
                    min="0"
                    max="100"
                    value={wallpaper.opacity || DEFAULT_WALLPAPER_OPACITY}
                    onChange={(event) => handleWallpaperOpacityChange(event.target.value)}
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  <span>{t("setting.preference.wallpaper-blur")}</span>
                  <Input
                    type="range"
                    min="0"
                    max="40"
                    value={wallpaper.blur || DEFAULT_WALLPAPER_BLUR}
                    onChange={(event) => handleWallpaperBlurChange(event.target.value)}
                  />
                </label>
                <div className="grid gap-1 text-xs text-muted-foreground">
                  <span>{t("setting.preference.wallpaper-fit")}</span>
                  <Select value={wallpaperFit} items={wallpaperFitOptions} onValueChange={handleWallpaperFitChange}>
                    <SelectTrigger aria-label={t("setting.preference.wallpaper-fit")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {wallpaperFitOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <input ref={wallpaperFileInputRef} type="file" accept="image/*" className="hidden" onChange={handleWallpaperUpload} />
            </div>
          </SettingListItem>
        </SettingList>
      </SettingGroup>

      <SettingGroup
        title={t("setting.preference.memo-defaults-title")}
        description={t("setting.preference.memo-defaults-description")}
        showSeparator
      >
        <SettingList>
          <SettingListItem
            label={t("setting.preference.default-memo-visibility")}
            description={t("setting.preference.default-memo-visibility-description")}
          >
            <Select
              value={setting.memoVisibility || "PRIVATE"}
              items={visibilityOptions}
              onValueChange={handleDefaultMemoVisibilityChanged}
            >
              <SelectTrigger className="min-w-fit">
                <div className="flex items-center gap-2">
                  <VisibilityIcon visibility={convertVisibilityFromString(setting.memoVisibility)} />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                {visibilityOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value} className="whitespace-nowrap">
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingListItem>
        </SettingList>
      </SettingGroup>
    </SettingSection>
  );
};

export default PreferencesSection;
