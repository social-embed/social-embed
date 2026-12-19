import { lookupBuiltinType } from "./api-builtins";

export interface TypeToken {
  external?: boolean;
  href?: string;
  kind: "ident" | "keyword" | "link" | "punct" | "string";
  text: string;
  title?: string;
}

export type TypeSymbolLinkTarget =
  | string
  | { external?: boolean; href: string; title?: string };

const TYPE_KEYWORDS = new Set([
  "any",
  "bigint",
  "boolean",
  "false",
  "keyof",
  "never",
  "null",
  "number",
  "object",
  "readonly",
  "string",
  "symbol",
  "true",
  "typeof",
  "undefined",
  "unknown",
  "void",
]);

const TOKEN_RE =
  /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[A-Za-z_$][A-Za-z0-9_$]*|=>|\[\]|\s+|.)/g;

/**
 * Tokenize a TypeScript type string into semantic spans while linking known
 * project symbols to their API reference pages and standard JS/DOM/TS/Lit
 * types to MDN, TypeScript Handbook, or Lit docs.
 */
export function tokenizeType(
  typeText: string,
  symbolLinks: ReadonlyMap<string, TypeSymbolLinkTarget>,
  options: { builtins?: boolean } = {},
): TypeToken[] {
  const includeBuiltins = options.builtins ?? false;
  const tokens: TypeToken[] = [];
  for (const match of typeText.matchAll(TOKEN_RE)) {
    const text = match[0];
    if (text.startsWith('"') || text.startsWith("'")) {
      tokens.push({ kind: "string", text });
    } else if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(text)) {
      const hit = symbolLinks.get(text);
      if (hit) {
        if (typeof hit === "string") {
          tokens.push({ href: hit, kind: "link", text });
        } else {
          tokens.push({
            external: hit.external,
            href: hit.href,
            kind: "link",
            text,
            title: hit.title,
          });
        }
      } else if (includeBuiltins) {
        const builtin = lookupBuiltinType(text);
        if (builtin) {
          tokens.push({
            external: true,
            href: builtin.href,
            kind: "link",
            text,
            title: `${text} (${builtin.source})`,
          });
        } else if (TYPE_KEYWORDS.has(text)) {
          tokens.push({ kind: "keyword", text });
        } else {
          tokens.push({ kind: "ident", text });
        }
      } else if (TYPE_KEYWORDS.has(text)) {
        tokens.push({ kind: "keyword", text });
      } else {
        tokens.push({ kind: "ident", text });
      }
    } else {
      tokens.push({ kind: "punct", text });
    }
  }
  return tokens;
}
