/**
 * Vite plugin that builds and serves the CDN bundles on-demand.
 *
 * This plugin intercepts requests to /cdn/*.js during dev and emits both
 * content-hashed (/cdn/o-embed.<hash>.js) and stable alias (/cdn/o-embed.js)
 * bundles during production builds.
 */
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve } from "node:path";
import { build, type Connect, type Plugin } from "vite";

const SOURCE_PATTERNS = [/packages\/lib\/src\//, /packages\/wc\/src\//];
const VIRTUAL_ID = "virtual:local-cdn-urls";
const RESOLVED_VIRTUAL_ID = `\0${VIRTUAL_ID}`;

type BundleType = "lib" | "wc";

interface BundleCache {
  code: string;
  hashedFile: string;
  map: string;
}

export function getHashedBundleName(baseName: string, code: string): string {
  const hash = createHash("sha256").update(code).digest("hex").slice(0, 8);
  return `${baseName}.${hash}.js`;
}

export function rewriteSourceMappingUrl(
  code: string,
  base: string,
  hashedMap: string,
): string {
  return code.replace(
    new RegExp(`//# sourceMappingURL=${base}\\.js\\.map(?=\\s*$)`),
    `//# sourceMappingURL=${hashedMap}`,
  );
}

export function localCdnPlugin(): Plugin {
  const cache = new Map<BundleType, BundleCache>();
  const buildPromises = new Map<BundleType, Promise<void>>();
  let isBuild = false;

  // Get the packages directory (site -> packages)
  const packagesDir = resolve(import.meta.dirname, "../..");

  async function buildBundle(
    type: BundleType,
    logger: {
      info: (msg: string) => void;
      error: (msg: string) => void;
    },
  ): Promise<void> {
    const startTime = Date.now();

    try {
      const isLib = type === "lib";
      const entry = isLib
        ? resolve(packagesDir, "lib/src/index.ts")
        : resolve(packagesDir, "wc/src/OEmbedElement.ts");
      const fileName = isLib ? "lib.js" : "o-embed.js";
      const root = isLib
        ? resolve(packagesDir, "lib")
        : resolve(packagesDir, "wc");
      const alias: Record<string, string> = isLib
        ? {}
        : { "@social-embed/lib": resolve(packagesDir, "lib/src/index.ts") };

      const result = await build({
        build: {
          lib: {
            entry,
            fileName: () => fileName,
            formats: ["es"],
          },
          rolldownOptions: {
            external: [],
          },
          sourcemap: true,
          write: false,
        },
        configFile: false,
        logLevel: "warn",
        resolve: {
          alias,
        },
        root,
      });

      // Extract code from build result
      if (Array.isArray(result)) {
        for (const output of result[0].output) {
          if (output.type === "chunk" && output.isEntry) {
            cache.set(type, {
              code: output.code,
              hashedFile: getHashedBundleName(
                isLib ? "lib" : "o-embed",
                output.code,
              ),
              map: output.map?.toString() ?? "",
            });
          }
        }
      }

      const duration = Date.now() - startTime;
      logger.info(`[local-cdn] Built ${type} in ${duration}ms`);
    } catch (error) {
      logger.error(
        `[local-cdn] Build ${type} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  async function ensureBuilt(
    type: BundleType,
    logger: {
      info: (msg: string) => void;
      error: (msg: string) => void;
    },
  ): Promise<BundleCache | undefined> {
    if (!cache.has(type)) {
      if (!buildPromises.has(type)) {
        const promise = buildBundle(type, logger).finally(() => {
          buildPromises.delete(type);
        });
        buildPromises.set(type, promise);
      }
      await buildPromises.get(type);
    }
    return cache.get(type);
  }

  const defaultLogger = {
    error: (msg: string) => console.error(msg),
    info: (msg: string) => console.log(msg),
  };

  return {
    configResolved(config) {
      isBuild = config.command === "build";
    },

    configureServer(server) {
      // Watch for source changes and invalidate cache
      server.watcher.on("change", (file) => {
        if (SOURCE_PATTERNS.some((p) => p.test(file))) {
          cache.clear();
          server.config.logger.info("[local-cdn] Cache invalidated");
        }
      });

      // Serve the CDN bundles
      const serveBundle = async (
        req: IncomingMessage,
        res: ServerResponse,
        next: Connect.NextFunction,
      ) => {
        const url = req.url ?? "";

        // Match /cdn/lib.js, /cdn/lib.js.map, /cdn/o-embed.js, /cdn/o-embed.js.map
        const libMatch = url.match(/^\/cdn\/lib(?:\.[a-f0-9]+)?\.js(\.map)?$/);
        const wcMatch = url.match(
          /^\/cdn\/o-embed(?:\.[a-f0-9]+)?\.js(\.map)?$/,
        );

        if (!libMatch && !wcMatch) {
          return next();
        }

        const type: BundleType = libMatch ? "lib" : "wc";
        const isMap = !!(libMatch?.[1] || wcMatch?.[1]);

        let bundleCache: BundleCache | undefined;
        try {
          bundleCache = await ensureBuilt(type, server.config.logger);
        } catch {
          res.statusCode = 500;
          res.end("Build failed");
          return;
        }

        if (!bundleCache) {
          res.statusCode = 500;
          res.end("Build failed");
          return;
        }

        // Serve the appropriate file
        if (isMap) {
          res.setHeader("Content-Type", "application/json");
          res.end(bundleCache.map);
        } else {
          res.setHeader("Content-Type", "application/javascript");
          res.end(bundleCache.code);
        }
      };
      server.middlewares.use((req, res, next) => {
        serveBundle(req, res, next).catch(next);
      });
    },

    async load(id) {
      if (id !== RESOLVED_VIRTUAL_ID) return null;
      if (!isBuild) {
        return `export const LOCAL_CDN_URLS = { lib: "/cdn/lib.js", wc: "/cdn/o-embed.js" };`;
      }
      const [libCache, wcCache] = await Promise.all([
        ensureBuilt("lib", defaultLogger),
        ensureBuilt("wc", defaultLogger),
      ]);
      const libFile = libCache?.hashedFile ?? "lib.js";
      const wcFile = wcCache?.hashedFile ?? "o-embed.js";
      return `export const LOCAL_CDN_URLS = { lib: "/cdn/${libFile}", wc: "/cdn/${wcFile}" };`;
    },

    name: "local-cdn",

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_VIRTUAL_ID;
      return null;
    },

    async writeBundle(options) {
      // Build CDN bundles for production
      const outDir = options.dir ?? "dist";
      const cdnDir = resolve(outDir, "cdn");

      // Ensure cdn directory exists
      await mkdir(cdnDir, { recursive: true });

      const [libCache, wcCache] = await Promise.all([
        ensureBuilt("lib", defaultLogger),
        ensureBuilt("wc", defaultLogger),
      ]);

      const writePair = async (base: string, entry: BundleCache) => {
        const hashedFile = entry.hashedFile;
        const hashedMap = `${hashedFile}.map`;
        const hashedCode = rewriteSourceMappingUrl(entry.code, base, hashedMap);
        await writeFile(resolve(cdnDir, `${base}.js`), entry.code);
        await writeFile(resolve(cdnDir, `${base}.js.map`), entry.map);
        await writeFile(resolve(cdnDir, hashedFile), hashedCode);
        await writeFile(resolve(cdnDir, hashedMap), entry.map);
      };

      if (libCache) {
        await writePair("lib", libCache);
      }

      if (wcCache) {
        await writePair("o-embed", wcCache);
      }
    },
  };
}
