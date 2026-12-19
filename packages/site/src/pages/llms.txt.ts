import type { APIRoute } from "astro";
import { buildLlmsTxt, loadDocRecords } from "../lib/docs-manifest";

export const GET: APIRoute = async ({ site }) => {
  const origin = site?.origin ?? "https://social-embed.org";
  const pages = await loadDocRecords(origin);
  return new Response(buildLlmsTxt(origin, pages), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
