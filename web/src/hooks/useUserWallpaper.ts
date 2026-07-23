import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { buildWallpaperCssVars, convertWallpaperFromProto } from "@/utils/wallpaper";

export const useUserWallpaper = () => {
  const { userGeneralSetting } = useAuth();

  useEffect(() => {
    const cssVars = buildWallpaperCssVars(convertWallpaperFromProto(userGeneralSetting?.wallpaper));

    for (const [name, value] of Object.entries(cssVars)) {
      document.documentElement.style.setProperty(name, value);
    }

    if (cssVars["--memos-wallpaper-image"] === "none") {
      document.documentElement.style.removeProperty("--memos-wallpaper-opacity");
      document.documentElement.style.removeProperty("--memos-wallpaper-blur");
      document.documentElement.style.removeProperty("--memos-wallpaper-size");
      document.documentElement.style.removeProperty("--memos-wallpaper-repeat");
    }
  }, [userGeneralSetting?.wallpaper]);
};
