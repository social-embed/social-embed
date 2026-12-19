export interface BuiltinTypeLink {
  href: string;
  source: "Lit" | "MDN" | "TypeScript";
}

const mdnGlobal = (page: string): BuiltinTypeLink => ({
  href: `https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/${page}`,
  source: "MDN",
});

const mdnDom = (page: string): BuiltinTypeLink => ({
  href: `https://developer.mozilla.org/en-US/docs/Web/API/${page}`,
  source: "MDN",
});

const tsUtility = (fragment: string): BuiltinTypeLink => ({
  href: `https://www.typescriptlang.org/docs/handbook/utility-types.html#${fragment}`,
  source: "TypeScript",
});

const tsHandbook = (page: string): BuiltinTypeLink => ({
  href: `https://www.typescriptlang.org/docs/handbook/2/${page}`,
  source: "TypeScript",
});

const litDoc = (page: string): BuiltinTypeLink => ({
  href: `https://lit.dev/docs/${page}`,
  source: "Lit",
});

/**
 * Curated external documentation destinations for standard JavaScript, DOM,
 * TypeScript, and Lit types referenced in signatures and API prose.
 */
export const BUILTIN_TYPE_LINKS: Readonly<Record<string, BuiltinTypeLink>> = {
  // JavaScript globals (MDN)
  Array: mdnGlobal("Array"),
  bigint: mdnGlobal("BigInt"),
  boolean: mdnGlobal("Boolean"),
  Boolean: mdnGlobal("Boolean"),
  Date: mdnGlobal("Date"),
  Error: mdnGlobal("Error"),
  Function: mdnGlobal("Function"),
  JSON: mdnGlobal("JSON"),
  Map: mdnGlobal("Map"),
  null: {
    href: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/null",
    source: "MDN",
  },
  number: mdnGlobal("Number"),
  Number: mdnGlobal("Number"),
  Object: mdnGlobal("Object"),
  Promise: mdnGlobal("Promise"),
  ReadonlyArray: mdnGlobal("Array"),
  RegExp: mdnGlobal("RegExp"),
  Set: mdnGlobal("Set"),
  string: mdnGlobal("String"),
  String: mdnGlobal("String"),
  symbol: mdnGlobal("Symbol"),
  Symbol: mdnGlobal("Symbol"),
  TypeError: mdnGlobal("TypeError"),
  Uint8Array: mdnGlobal("Uint8Array"),
  undefined: mdnGlobal("undefined"),
  URL: mdnDom("URL"),

  // TypeScript primitives & utility types
  any: tsHandbook("everyday-types.html#any"),
  Awaited: tsUtility("awaitedtype"),
  Exclude: tsUtility("excludeuniontype-excludedmembers"),
  Extract: tsUtility("extracttype-union"),
  never: tsHandbook("functions.html#never"),
  NonNullable: tsUtility("nonnullabletype"),
  Omit: tsUtility("omittype-keys"),
  Parameters: tsUtility("parameterstype"),
  Partial: tsUtility("partialtype"),
  Pick: tsUtility("picktype-keys"),
  Readonly: tsUtility("readonlytype"),
  Record: tsUtility("recordkeys-type"),
  Required: tsUtility("requiredtype"),
  ReturnType: tsUtility("returntypetype"),
  unknown: tsHandbook("functions.html#unknown"),
  void: tsHandbook("functions.html#void"),

  // DOM / Web API (MDN)
  CSSStyleSheet: mdnDom("CSSStyleSheet"),
  CustomEvent: mdnDom("CustomEvent"),
  Document: mdnDom("Document"),
  Element: mdnDom("Element"),
  Event: mdnDom("Event"),
  HTMLElement: mdnDom("HTMLElement"),
  HTMLIFrameElement: mdnDom("HTMLIFrameElement"),
  Node: mdnDom("Node"),
  ShadowRoot: mdnDom("ShadowRoot"),
  Window: mdnDom("Window"),

  // Lit (lit.dev)
  CSSResult: litDoc("api/LitElement/#CSSResult"),
  CSSResultGroup: litDoc("api/LitElement/#CSSResultGroup"),
  LitElement: litDoc("api/LitElement/"),
  nothing: litDoc("api/templates/#nothing"),
  PropertyValues: litDoc("api/ReactiveElement/#PropertyValues"),
  ReactiveElement: litDoc("api/ReactiveElement/"),
  TemplateResult: litDoc("api/templates/#TemplateResult"),
};

/**
 * Look up an external documentation link for a built-in JS, DOM, TypeScript,
 * or Lit type name.
 */
export function lookupBuiltinType(name: string): BuiltinTypeLink | undefined {
  return BUILTIN_TYPE_LINKS[name];
}
