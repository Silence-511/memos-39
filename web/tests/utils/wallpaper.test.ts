import { describe, expect, test } from "vitest";
import { buildWallpaperCssVars } from "@/utils/wallpaper";

describe("buildWallpaperCssVars", () => {
  test("builds CSS variables for enabled wallpaper", () => {
    expect(
      buildWallpaperCssVars({
        enabled: true,
        url: "https://example.com/a.jpg",
        opacity: 65,
        blur: 6,
        fit: "cover",
      }),
    ).toEqual({
      "--memos-wallpaper-image": 'url("https://example.com/a.jpg")',
      "--memos-wallpaper-opacity": "0.65",
      "--memos-wallpaper-blur": "6px",
      "--memos-wallpaper-size": "cover",
      "--memos-wallpaper-repeat": "no-repeat",
    });
  });

  test("returns empty wallpaper image when disabled", () => {
    expect(buildWallpaperCssVars({ enabled: false })).toEqual({
      "--memos-wallpaper-image": "none",
    });
  });
});
