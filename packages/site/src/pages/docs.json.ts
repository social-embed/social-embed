import type { APIRoute } from "astro";
import { buildDocsManifest, loadDocRecords } from "../lib/docs-manifest";

export const GET: APIRoute = async ({ site }) => {
  const origin = site?.origin ?? "https://social-embed.org";
  const pages = await loadDocRecords(origin);
  const manifest = buildDocsManifest(origin, pages);
  return new Response(`${JSON.stringify(manifest, null, 2)}\n`, {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
