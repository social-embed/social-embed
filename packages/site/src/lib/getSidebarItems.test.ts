import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

const providersDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../content/docs/wc/providers",
);

function loadProviderDocs() {
  return readdirSync(providersDir)
    .filter((file) => file.endsWith(".mdx") || file.endsWith(".md"))
    .map((file) => {
      const content = readFileSync(path.join(providersDir, file), "utf8");
      const frontmatter = content.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
      const title = frontmatter.match(/^title:\s*(.+)$/m)?.[1]?.trim();
      const sidebarLabel = frontmatter
        .match(/^sidebar_label:\s*(.+)$/m)?.[1]
        ?.trim();
      const orderMatch = frontmatter.match(
        /^sidebar:\s*\n(?:[ \t]+.*\n)*?[ \t]+order:\s*(\d+)/m,
      );
      return {
        data: {
          sidebar: orderMatch ? { order: Number(orderMatch[1]) } : undefined,
          sidebar_label: sidebarLabel,
          title,
        },
        id: `wc/providers/${file}`,
      };
    });
}

vi.mock("astro:content", () => ({
  getCollection: vi.fn(() => loadProviderDocs()),
}));

import { getSidebarItems, isSection } from "./getSidebarItems";

describe("getSidebarItems Providers section", () => {
  it("renders Providers expanded and ordered by popularity with Generic Fallback last", async () => {
    const items = await getSidebarItems("wc");
    const providers = items.find(
      (item) => isSection(item) && item.label === "Providers",
    );

    expect(providers).toBeDefined();
    if (!providers || !isSection(providers)) return;

    expect(providers.collapsed).toBeFalsy();
    expect(providers.items.map((item) => item.label)).toEqual([
      "YouTube",
      "Spotify",
      "Vimeo",
      "Loom",
      "Wistia",
      "DailyMotion",
      "EdPuzzle",
      "Generic Fallback",
    ]);
  });
});
