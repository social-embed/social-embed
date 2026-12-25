import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

const MOUNT_PREFIX = "/examples-embed/";
const MIME_TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

/**
 * Serves staged standalone example sub-builds during `astro dev` and copies
 * them into `dist/examples-embed/<name>/` after Pagefind, Expressive Code
 * stylesheet hoisting, and Markdown twins finish.
 */
export function examplesEmbedIntegration(options?: {
  stageRoot?: string;
}): AstroIntegration {
  const stageRoot =
    options?.stageRoot ??
    path.resolve(import.meta.dirname, "../.examples-embed");

  return {
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        if (!existsSync(stageRoot)) {
          logger.warn("No staged examples in .examples-embed/; skipping copy.");
          return;
        }
        const outRoot = path.join(fileURLToPath(dir), "examples-embed");
        let count = 0;
        for (const entry of readdirSync(stageRoot, { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          cpSync(
            path.join(stageRoot, entry.name),
            path.join(outRoot, entry.name),
            { recursive: true },
          );
          count += 1;
        }
        logger.info(`Copied ${count} staged example embed(s) to ${outRoot}`);
      },
      "astro:server:setup": ({ server }) => {
        server.middlewares.use(
          (req: IncomingMessage, res: ServerResponse, next: () => void) => {
            const rawPath = (req.url ?? "").split("?", 1)[0] ?? "";
            if (!rawPath.startsWith(MOUNT_PREFIX)) {
              next();
              return;
            }
            let pathname: string;
            try {
              pathname = decodeURIComponent(rawPath);
            } catch {
              res.statusCode = 400;
              res.end("Bad request");
              return;
            }
            if (!existsSync(stageRoot)) {
              res.statusCode = 404;
              res.end("Example embed not built. Run: pnpm run examples:build");
              return;
            }

            const rel = pathname.slice(MOUNT_PREFIX.length);
            let candidate = path.resolve(stageRoot, rel);
            if (
              candidate !== stageRoot &&
              !candidate.startsWith(`${stageRoot}${path.sep}`)
            ) {
              res.statusCode = 403;
              res.end("Forbidden");
              return;
            }

            if (existsSync(candidate) && statSync(candidate).isDirectory()) {
              candidate = path.join(candidate, "index.html");
            }

            if (!existsSync(candidate) || !statSync(candidate).isFile()) {
              res.statusCode = 404;
              res.end(
                `Example asset not found: ${pathname}. Run: pnpm run examples:build`,
              );
              return;
            }

            const ext = path.extname(candidate).toLowerCase();
            res.setHeader(
              "Content-Type",
              MIME_TYPES[ext] ?? "application/octet-stream",
            );
            res.end(readFileSync(candidate));
          },
        );
      },
    },
    name: "social-embed:examples-embed",
  };
}
