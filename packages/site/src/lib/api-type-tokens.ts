export interface TypeToken {
  href?: string;
  kind: "ident" | "keyword" | "link" | "punct" | "string";
  text: string;
}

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
 * exported symbols to their canonical API reference anchors.
 */
export function tokenizeType(
  typeText: string,
  symbolLinks: ReadonlyMap<string, string>,
): TypeToken[] {
  const tokens: TypeToken[] = [];
  for (const match of typeText.matchAll(TOKEN_RE)) {
    const text = match[0];
    if (text.startsWith('"') || text.startsWith("'")) {
      tokens.push({ kind: "string", text });
    } else if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(text)) {
      const href = symbolLinks.get(text);
      if (href) {
        tokens.push({ href, kind: "link", text });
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
