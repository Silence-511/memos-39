import type { UserSetting_WallpaperSetting } from "@/types/proto/api/v1/user_service_pb";
import { UserSetting_WallpaperSetting_Fit } from "@/types/proto/api/v1/user_service_pb";

export type WallpaperFitValue = "cover" | "contain" | "repeat";

interface WallpaperCssInput {
  enabled?: boolean;
  url?: string;
  opacity?: number;
  blur?: number;
  fit?: WallpaperFitValue;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export const DEFAULT_WALLPAPER_OPACITY = 40;
export const DEFAULT_WALLPAPER_BLUR = 0;
export const DEFAULT_WALLPAPER_FIT: WallpaperFitValue = "cover";

export const convertWallpaperFitFromProto = (fit?: UserSetting_WallpaperSetting_Fit): WallpaperFitValue => {
  switch (fit) {
    case UserSetting_WallpaperSetting_Fit.CONTAIN:
      return "contain";
    case UserSetting_WallpaperSetting_Fit.REPEAT:
      return "repeat";
    default:
      return "cover";
  }
};

export const convertWallpaperFitToProto = (fit: WallpaperFitValue): UserSetting_WallpaperSetting_Fit => {
  switch (fit) {
    case "contain":
      return UserSetting_WallpaperSetting_Fit.CONTAIN;
    case "repeat":
      return UserSetting_WallpaperSetting_Fit.REPEAT;
    default:
      return UserSetting_WallpaperSetting_Fit.COVER;
  }
};

export const buildWallpaperCssVars = (wallpaper?: WallpaperCssInput): Record<string, string> => {
  if (!wallpaper?.enabled || !wallpaper.url) {
    return {
      "--memos-wallpaper-image": "none",
    };
  }

  const fit = wallpaper.fit || DEFAULT_WALLPAPER_FIT;
  const opacity = clamp(wallpaper.opacity ?? DEFAULT_WALLPAPER_OPACITY, 0, 100) / 100;
  const blur = clamp(wallpaper.blur ?? DEFAULT_WALLPAPER_BLUR, 0, 40);

  return {
    "--memos-wallpaper-image": `url("${wallpaper.url.replaceAll('"', '\\"')}")`,
    "--memos-wallpaper-opacity": opacity.toString(),
    "--memos-wallpaper-blur": `${blur}px`,
    "--memos-wallpaper-size": fit === "repeat" ? "auto" : fit,
    "--memos-wallpaper-repeat": fit === "repeat" ? "repeat" : "no-repeat",
  };
};

export const convertWallpaperFromProto = (wallpaper?: UserSetting_WallpaperSetting): WallpaperCssInput => ({
  enabled: wallpaper?.enabled,
  url: wallpaper?.url,
  opacity: wallpaper?.opacity || DEFAULT_WALLPAPER_OPACITY,
  blur: wallpaper?.blur || DEFAULT_WALLPAPER_BLUR,
  fit: convertWallpaperFitFromProto(wallpaper?.fit),
});
