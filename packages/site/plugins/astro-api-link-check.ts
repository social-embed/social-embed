import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

const pluginDir = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(pluginDir, "..");
const reportPath = path.join(siteRoot, ".astro/api-link-report.ndjson");
const dataStorePath = path.join(siteRoot, ".astro/data-store.json");

/**
 * Coordinates the Sätteri API linker across Vite's separate markdown and
 * build-hook module realms using an NDJSON report file on disk.
 */
export function apiLinkCheckIntegration(): AstroIntegration {
  return {
    hooks: {
      "astro:build:done": ({ logger }) => {
        if (!existsSync(reportPath)) {
          logger.warn(
            "api-link-check: report file missing (linker did not run)",
          );
          return;
        }
        const content = readFileSync(reportPath, "utf8").trim();
        if (!content) {
          logger.info("api-link-check: 0 dangling api: references");
          return;
        }
        const lines = content.split("\n").map((line) => {
          const item = JSON.parse(line) as { file: string; symbol: string };
          return `${item.file}: unresolved api:${item.symbol}`;
        });
        throw new Error(`Dangling API symbol references:\n${lines.join("\n")}`);
      },
      "astro:config:setup": ({ command }) => {
        process.env.SOCIAL_EMBED_API_LINK_REPORT = reportPath;
        if (command === "build") {
          rmSync(dataStorePath, { force: true });
          writeFileSync(reportPath, "");
        }
      },
    },
    name: "social-embed:api-link-check",
  };
}
