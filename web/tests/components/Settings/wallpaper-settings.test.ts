import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

describe("wallpaper settings", () => {
  test("adds full wallpaper controls to preferences", () => {
    const source = readFileSync(resolve(__dirname, "../../../src/components/Settings/PreferencesSection.tsx"), "utf8");

    expect(source).toContain("handleWallpaperUpload");
    expect(source).toContain("handleWallpaperUrlChange");
    expect(source).toContain("wallpaper-opacity");
    expect(source).toContain("wallpaper-blur");
    expect(source).toContain("wallpaper-fit");
    expect(source).toContain("clear-wallpaper");
  });

  test("does not wrap wallpaper fit select in a native label", () => {
    const source = readFileSync(resolve(__dirname, "../../../src/components/Settings/PreferencesSection.tsx"), "utf8");

    expect(source).toContain('aria-label={t("setting.preference.wallpaper-fit")}');
    expect(source).not.toContain(
      '<label className="grid gap-1 text-xs text-muted-foreground">\n                  <span>{t("setting.preference.wallpaper-fit")}</span>\n                  <Select',
    );
  });
});
