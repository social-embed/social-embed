import apiModelJson from "../data/api-model.json";

interface RawApiMember {
  description: string;
  examples?: string[];
  kind?: string;
  name: string;
  params?: ApiParam[];
  returns?: string;
  returnType?: string;
  signature: string;
  source?: ApiSourceRef;
  throws?: string;
  valueType?: string;
}

interface RawApiModel {
  lib: {
    exports: Array<{
      examples?: string[];
      group: string;
      kind: string;
      members?: RawApiMember[];
      name: string;
      params?: ApiParam[];
      returns?: string;
      returnType?: string;
      signature: string;
      source?: ApiSourceRef;
      summary: string;
      throws?: string;
      valueType?: string;
    }>;
  };
  wc: {
    attributes: Array<{
      defaultValue?: string;
      description: string;
      examples?: string[];
      name: string;
      source?: ApiSourceRef;
      type: string;
    }>;
    className: string;
    cssProps: Array<{
      description: string;
      examples?: string[];
      name: string;
      source?: ApiSourceRef;
    }>;
    examples?: string[];
    methods: Array<{
      description: string;
      examples?: string[];
      name: string;
      params?: ApiParam[];
      provider?: string;
      returns?: string;
      returnType?: string;
      signature?: string;
      source?: ApiSourceRef;
      throws?: string;
    }>;
    properties: Array<{
      description: string;
      examples?: string[];
      name: string;
      signature?: string;
      source?: ApiSourceRef;
    }>;
    slots: Array<{
      description: string;
      examples?: string[];
      name: string;
      source?: ApiSourceRef;
    }>;
    source?: ApiSourceRef;
    staticDefaults: Array<{
      description: string;
      examples?: string[];
      name: string;
      provider?: string;
      signature?: string;
      source?: ApiSourceRef;
    }>;
    summary: string;
    tagName: string;
  };
}

const apiModel = apiModelJson as unknown as RawApiModel;

export type ApiKind =
  | "attribute"
  | "class"
  | "const"
  | "cssprop"
  | "function"
  | "interface"
  | "method"
  | "property"
  | "slot";

export interface ApiParam {
  description: string;
  name: string;
  optional?: boolean;
  type?: string;
}

export interface ApiSourceRef {
  file: string;
  line: number;
}

export interface ApiSymbolLink {
  external?: boolean;
  href: string;
  kind?: ApiKind;
  title?: string;
}

export type SymbolLinkMap = ReadonlyMap<string, ApiSymbolLink>;

export interface ApiSymbolPage {
  bucketId: string;
  bucketLabel: string;
  defaultValue?: string;
  examples: string[];
  href: string;
  kind: ApiKind;
  members?: ApiSymbolPage[];
  name: string;
  owner?: string;
  params: ApiParam[];
  pkg: "lib" | "wc";
  provider?: string;
  qualifiedName: string;
  returns?: string;
  returnType?: string;
  signature: string;
  slug: string;
  source?: ApiSourceRef;
  summary: string;
  throws?: string;
  valueType?: string;
}

export interface ApiBucket {
  id: string;
  label: string;
  pages: ApiSymbolPage[];
  provider?: string;
}

const PROVIDER_ORDER = [
  { id: "youtube", label: "YouTube" },
  { id: "spotify", label: "Spotify" },
  { id: "vimeo", label: "Vimeo" },
  { id: "dailymotion", label: "DailyMotion" },
  { id: "loom", label: "Loom" },
  { id: "edpuzzle", label: "EdPuzzle" },
  { id: "wistia", label: "Wistia" },
] as const;

const PROVIDER_LABEL_BY_ID = new Map<string, string>(
  PROVIDER_ORDER.map((p) => [p.id, p.label]),
);
const PROVIDER_ID_BY_LABEL = new Map<string, string>(
  PROVIDER_ORDER.map((p) => [p.label, p.id]),
);

const KIND_RANK: Record<ApiKind, number> = {
  attribute: 4,
  class: 0,
  const: 6,
  cssprop: 7,
  function: 2,
  interface: 1,
  method: 3,
  property: 5,
  slot: 8,
};

const PRIMARY_OBJECT_NAMES = new Set([
  "OEmbedElement",
  "EmbedProviderRegistry",
  "EmbedProvider",
]);

function isPrimaryObject(page: ApiSymbolPage): boolean {
  if (PRIMARY_OBJECT_NAMES.has(page.name)) return true;
  if (page.provider && page.name.endsWith("Provider")) return true;
  return false;
}

function compareByElementOrder(a: ApiSymbolPage, b: ApiSymbolPage): number {
  const pa = isPrimaryObject(a) ? 0 : 1;
  const pb = isPrimaryObject(b) ? 0 : 1;
  if (pa !== pb) return pa - pb;
  const ka = KIND_RANK[a.kind];
  const kb = KIND_RANK[b.kind];
  if (ka !== kb) return ka - kb;
  return a.name.localeCompare(b.name);
}

function getOrThrowBucket(
  bucketMap: Map<string, ApiBucket>,
  id: string,
): ApiBucket {
  const bucket = bucketMap.get(id);
  if (!bucket) throw new Error(`Missing API bucket: ${id}`);
  return bucket;
}

function finalizeBuckets(
  bucketOrder: Array<{ id: string; label: string; provider?: string }>,
  bucketMap: Map<string, ApiBucket>,
): ApiBucket[] {
  const out: ApiBucket[] = [];
  for (const def of bucketOrder) {
    const bucket = bucketMap.get(def.id);
    if (!bucket || bucket.pages.length === 0) continue;
    out.push({
      ...bucket,
      pages: [...bucket.pages].sort(compareByElementOrder),
    });
  }
  return out;
}

function buildLibCatalog(): {
  buckets: ApiBucket[];
  pages: ApiSymbolPage[];
} {
  const bucketMap = new Map<string, ApiBucket>();
  const bucketOrder: Array<{ id: string; label: string; provider?: string }> = [
    { id: "universal", label: "Universal" },
    { id: "registry", label: "Registry & Types" },
    ...PROVIDER_ORDER.map((p) => ({
      id: `provider-${p.id}`,
      label: p.label,
      provider: p.id,
    })),
  ];
  for (const def of bucketOrder) {
    bucketMap.set(def.id, { ...def, pages: [] });
  }

  const allPages: ApiSymbolPage[] = [];

  for (const exp of apiModel.lib.exports) {
    const providerId = PROVIDER_ID_BY_LABEL.get(exp.group);
    const bucketId = providerId
      ? `provider-${providerId}`
      : exp.group === "Universal"
        ? "universal"
        : "registry";
    const bucket = getOrThrowBucket(bucketMap, bucketId);
    const slug = providerId
      ? `providers/${providerId}/${exp.name}`
      : `${bucketId}/${exp.name}`;
    const href = `/lib/api-reference/${slug}/`;

    const memberPages: ApiSymbolPage[] = (exp.members ?? []).map((m) => {
      const mSlug = `${slug}/${m.name}`;
      const mKind: ApiKind = m.kind === "method" ? "method" : "property";
      return {
        bucketId,
        bucketLabel: bucket.label,
        examples: m.examples ?? [],
        href: `/lib/api-reference/${mSlug}/`,
        kind: mKind,
        name: m.name,
        owner: exp.name,
        params: m.params ?? [],
        pkg: "lib" as const,
        provider: providerId,
        qualifiedName: `${exp.name}.${m.name}`,
        returns: m.returns,
        returnType: m.returnType,
        signature: m.signature,
        slug: mSlug,
        source: m.source,
        summary: m.description,
        throws: m.throws,
        valueType: m.valueType,
      };
    });
    memberPages.sort(compareByElementOrder);

    const page: ApiSymbolPage = {
      bucketId,
      bucketLabel: bucket.label,
      examples: exp.examples ?? [],
      href,
      kind: exp.kind as ApiKind,
      ...(memberPages.length > 0 ? { members: memberPages } : {}),
      name: exp.name,
      params: exp.params ?? [],
      pkg: "lib",
      provider: providerId,
      qualifiedName: exp.name,
      returns: exp.returns,
      returnType: exp.returnType,
      signature: exp.signature,
      slug,
      source: exp.source,
      summary: exp.summary,
      throws: exp.throws,
      valueType: exp.valueType,
    };

    bucket.pages.push(page);
    allPages.push(page, ...memberPages);
  }

  const buckets = finalizeBuckets(bucketOrder, bucketMap);

  return { buckets, pages: allPages };
}

function buildWcCatalog(): {
  buckets: ApiBucket[];
  pages: ApiSymbolPage[];
} {
  const wc = apiModel.wc;
  const bucketMap = new Map<string, ApiBucket>();
  const bucketOrder: Array<{ id: string; label: string; provider?: string }> = [
    { id: "element", label: "Element" },
    { id: "attributes", label: "Attributes" },
    { id: "properties", label: "Properties" },
    { id: "slots", label: "Slots" },
    { id: "css-properties", label: "CSS custom properties" },
    { id: "methods", label: "Core methods" },
    ...PROVIDER_ORDER.map((p) => ({
      id: `provider-${p.id}`,
      label: p.label,
      provider: p.id,
    })),
  ];
  for (const def of bucketOrder) {
    bucketMap.set(def.id, { ...def, pages: [] });
  }

  const allPages: ApiSymbolPage[] = [];

  const elementMembers: ApiSymbolPage[] = [];

  for (const attr of wc.attributes) {
    const slug = `attributes/${attr.name}`;
    const page: ApiSymbolPage = {
      bucketId: "attributes",
      bucketLabel: "Attributes",
      defaultValue: attr.defaultValue,
      examples: attr.examples ?? [],
      href: `/wc/api-reference/${slug}/`,
      kind: "attribute",
      name: attr.name,
      owner: wc.className,
      params: [],
      pkg: "wc",
      qualifiedName: `${wc.className}.${attr.name}`,
      signature: attr.defaultValue
        ? `${attr.name}: ${attr.type} = ${attr.defaultValue}`
        : `${attr.name}: ${attr.type}`,
      slug,
      source: attr.source,
      summary: attr.description,
      valueType: attr.type,
    };
    getOrThrowBucket(bucketMap, "attributes").pages.push(page);
    allPages.push(page);
    elementMembers.push(page);
  }

  for (const prop of wc.properties) {
    const slug = `properties/${prop.name}`;
    const rawSig = prop.signature ?? "";
    const colonIdx = rawSig.indexOf(":");
    const valueType =
      colonIdx >= 0 ? rawSig.slice(colonIdx + 1).trim() : undefined;
    const page: ApiSymbolPage = {
      bucketId: "properties",
      bucketLabel: "Properties",
      examples: prop.examples ?? [],
      href: `/wc/api-reference/${slug}/`,
      kind: "property",
      name: prop.name,
      owner: wc.className,
      params: [],
      pkg: "wc",
      qualifiedName: `${wc.className}.${prop.name}`,
      signature: prop.signature ?? prop.name,
      slug,
      source: prop.source,
      summary: prop.description,
      valueType,
    };
    getOrThrowBucket(bucketMap, "properties").pages.push(page);
    allPages.push(page);
    elementMembers.push(page);
  }

  for (const slot of wc.slots) {
    const slug = `slots/${slot.name}`;
    const page: ApiSymbolPage = {
      bucketId: "slots",
      bucketLabel: "Slots",
      examples: slot.examples ?? [],
      href: `/wc/api-reference/${slug}/`,
      kind: "slot",
      name: slot.name,
      owner: wc.className,
      params: [],
      pkg: "wc",
      qualifiedName: `<${wc.tagName}> slot ${slot.name}`,
      signature: slot.name,
      slug,
      source: slot.source,
      summary: slot.description,
    };
    getOrThrowBucket(bucketMap, "slots").pages.push(page);
    allPages.push(page);
  }

  for (const css of wc.cssProps) {
    const cleanSlug = css.name.replace(/^--/, "");
    const slug = `css-properties/${cleanSlug}`;
    const page: ApiSymbolPage = {
      bucketId: "css-properties",
      bucketLabel: "CSS custom properties",
      examples: css.examples ?? [],
      href: `/wc/api-reference/${slug}/`,
      kind: "cssprop",
      name: css.name,
      owner: wc.className,
      params: [],
      pkg: "wc",
      qualifiedName: css.name,
      signature: css.name,
      slug,
      source: css.source,
      summary: css.description,
    };
    getOrThrowBucket(bucketMap, "css-properties").pages.push(page);
    allPages.push(page);
  }

  for (const method of wc.methods) {
    const providerId = method.provider;
    const bucketId = providerId ? `provider-${providerId}` : "methods";
    const bucketLabel = providerId
      ? (PROVIDER_LABEL_BY_ID.get(providerId) ?? providerId)
      : "Core methods";
    const slug = providerId
      ? `providers/${providerId}/${method.name}`
      : `methods/${method.name}`;
    const page: ApiSymbolPage = {
      bucketId,
      bucketLabel,
      examples: method.examples ?? [],
      href: `/wc/api-reference/${slug}/`,
      kind: "method",
      name: method.name,
      owner: wc.className,
      params: method.params ?? [],
      pkg: "wc",
      provider: providerId,
      qualifiedName: `${wc.className}.${method.name}`,
      returns: method.returns,
      returnType: method.returnType,
      signature: method.signature ?? `${method.name}()`,
      slug,
      source: method.source,
      summary: method.description,
      throws: method.throws,
    };
    getOrThrowBucket(bucketMap, bucketId).pages.push(page);
    allPages.push(page);
    elementMembers.push(page);
  }

  for (const def of wc.staticDefaults) {
    const providerId = def.provider;
    const bucketId = providerId ? `provider-${providerId}` : "methods";
    const bucketLabel = providerId
      ? (PROVIDER_LABEL_BY_ID.get(providerId) ?? providerId)
      : "Core methods";
    const slug = providerId
      ? `providers/${providerId}/${def.name}`
      : `methods/${def.name}`;
    const page: ApiSymbolPage = {
      bucketId,
      bucketLabel,
      examples: def.examples ?? [],
      href: `/wc/api-reference/${slug}/`,
      kind: "const",
      name: def.name,
      owner: wc.className,
      params: [],
      pkg: "wc",
      provider: providerId,
      qualifiedName: `${wc.className}.${def.name}`,
      signature: def.signature ?? `static ${def.name}`,
      slug,
      source: def.source,
      summary: def.description,
    };
    getOrThrowBucket(bucketMap, bucketId).pages.push(page);
    allPages.push(page);
    elementMembers.push(page);
  }

  elementMembers.sort(compareByElementOrder);

  const elementPage: ApiSymbolPage = {
    bucketId: "element",
    bucketLabel: "Element",
    examples: wc.examples ?? [],
    href: `/wc/api-reference/${wc.className}/`,
    kind: "class",
    members: elementMembers,
    name: wc.className,
    params: [],
    pkg: "wc",
    qualifiedName: wc.className,
    signature: `class ${wc.className}`,
    slug: wc.className,
    source: wc.source,
    summary: wc.summary,
  };

  getOrThrowBucket(bucketMap, "element").pages.push(elementPage);
  allPages.unshift(elementPage);

  const buckets = finalizeBuckets(bucketOrder, bucketMap);

  return { buckets, pages: allPages };
}

const libCatalog = buildLibCatalog();
const wcCatalog = buildWcCatalog();

export const LIB_API_BUCKETS: ApiBucket[] = libCatalog.buckets;
export const WC_API_BUCKETS: ApiBucket[] = wcCatalog.buckets;
export const LIB_API_PAGES: ApiSymbolPage[] = libCatalog.pages;
export const WC_API_PAGES: ApiSymbolPage[] = wcCatalog.pages;
export const ALL_API_PAGES: ApiSymbolPage[] = [
  ...LIB_API_PAGES,
  ...WC_API_PAGES,
];

/**
 * Canonical lookup map from symbol spellings (`name`, `Owner.member`,
 * `Owner.member()`, `<o-embed>`, CSS custom property) to per-symbol pages.
 */
export function buildSymbolLinkMap(): SymbolLinkMap {
  const map = new Map<string, ApiSymbolLink>();
  for (const page of ALL_API_PAGES) {
    const entry: ApiSymbolLink = {
      href: page.href,
      kind: page.kind,
      title: `${page.qualifiedName} (${page.kind})`,
    };
    if (!page.owner) {
      map.set(page.name, entry);
    } else {
      map.set(page.qualifiedName, entry);
      if (page.kind === "method") {
        map.set(`${page.qualifiedName}()`, entry);
      }
      if (page.kind === "cssprop") {
        map.set(page.name, entry);
      }
    }
  }
  const wcRoot = map.get(apiModel.wc.className);
  if (wcRoot) {
    map.set(`<${apiModel.wc.tagName}>`, wcRoot);
  }
  return map;
}

export const API_SYMBOL_LINKS: SymbolLinkMap = buildSymbolLinkMap();

export function getApiBuckets(pkg: "lib" | "wc"): ApiBucket[] {
  return pkg === "lib" ? LIB_API_BUCKETS : WC_API_BUCKETS;
}

export function getApiHrefMap(): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of API_SYMBOL_LINKS.entries()) {
    out.set(k, v.href);
  }
  return out;
}
