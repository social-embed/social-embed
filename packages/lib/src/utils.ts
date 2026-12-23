import { assertUrlLength, type EmbedProvider } from "./provider.js";
import { defaultRegistry } from "./registry.js";

export const isString = (val: unknown): val is string => {
  return typeof val === "string";
};

export const isRegExp = (val: unknown): val is RegExp => {
  return val instanceof RegExp;
};

/**
 * Factory to create regex matchers
 *
 * @param regex Regular expression or string pattern to match
 */
export const matcher =
  (regex: RegExp | string): ((value: string) => boolean) =>
  (value: string) => {
    if (!isString(value)) return false;
    assertUrlLength(value);
    return !isRegExp(regex)
      ? value.includes(regex)
      : new RegExp(regex).test(value);
  };

/**
 * Returns the first registered provider that can handle a given URL.
 *
 * @remarks
 * Internally calls {@link EmbedProviderRegistry.findProviderByUrl}.
 * Returns `undefined` if no known provider matches.
 *
 * @param url - The URL to check.
 *
 * @example
 * ```ts
 * getProviderFromUrl("https://youtu.be/FTQbiNvZqaY")?.name; // => "YouTube"
 * getProviderFromUrl("https://example.com"); // => undefined
 * ```
 */
export function getProviderFromUrl(url: string): EmbedProvider | undefined {
  if (!url) return undefined;
  return defaultRegistry.findProviderByUrl(url);
}

/**
 * Resolves an embed URL using a matched {@link EmbedProvider} without scanning the registry again.
 *
 * @param provider - The matched provider instance.
 * @param url - The user-supplied media URL.
 * @returns The embeddable URL string, or an empty string if no ID is extracted.
 *
 * @example
 * ```ts
 * resolveProviderEmbedUrl(YouTubeProvider, "https://youtu.be/FTQbiNvZqaY"); // => "https://www.youtube.com/embed/FTQbiNvZqaY"
 * ```
 */
export function resolveProviderEmbedUrl(
  provider: EmbedProvider,
  url: string,
): string {
  const rawId = provider.getIdFromUrl(url);
  if (Array.isArray(rawId)) {
    const [id, ...rest] = rawId;
    if (!id) return "";
    return provider.getEmbedUrlFromId(id, ...rest);
  }
  if (!rawId) return "";
  return provider.getEmbedUrlFromId(rawId);
}

/**
 * Converts a recognized media URL to an embeddable iframe-friendly URL.
 *
 * @remarks
 * - If the URL is recognized, calls the provider’s `getIdFromUrl()` and `getEmbedUrlFromId()`.
 * - If no provider is found, returns an empty string.
 *
 * @param url - The user-supplied media URL (e.g., a YouTube link).
 * @returns The embeddable URL string (e.g., `https://www.youtube.com/embed/...`) or an empty string.
 *
 * @example
 * ```ts
 * convertUrlToEmbedUrl("https://youtu.be/FTQbiNvZqaY"); // => "https://www.youtube.com/embed/FTQbiNvZqaY"
 * convertUrlToEmbedUrl("https://vimeo.com/123456789/0a1b2c3d4e"); // => "https://player.vimeo.com/video/123456789?h=0a1b2c3d4e"
 * convertUrlToEmbedUrl("https://example.com"); // => ""
 * ```
 */
export function convertUrlToEmbedUrl(url: string): string {
  const provider = getProviderFromUrl(url);
  if (!provider) return "";
  return resolveProviderEmbedUrl(provider, url);
}
