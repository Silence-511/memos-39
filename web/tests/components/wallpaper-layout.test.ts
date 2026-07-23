import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const readSource = (path: string) => readFileSync(resolve(__dirname, "../../src", path), "utf8");

describe("wallpaper layout transparency", () => {
  test("uses translucent layout surfaces around the home page", () => {
    expect(readSource("layouts/RootLayout.tsx")).toContain("wallpaper-panel");
    expect(readSource("layouts/MainLayout.tsx")).toContain("wallpaper-panel");
    expect(readSource("components/MemoExplorer/MemoExplorer.tsx")).toContain("wallpaper-panel");
    expect(readSource("pages/Home.tsx")).toContain("wallpaper-shell");
  });

  test("defines shared wallpaper surface styles", () => {
    const css = readSource("index.css");

    expect(css).toContain(".wallpaper-shell");
    expect(css).toContain(".wallpaper-panel");
    expect(css).toContain(".wallpaper-card");
    expect(css).toContain("backdrop-filter: blur(16px)");
  });
});
