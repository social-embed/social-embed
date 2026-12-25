import {
  assertUrlLength,
  type EmbedProvider,
  isWithinUrlLength,
} from "../provider.js";

/**
 * A regex pattern that matches Vimeo video URLs.
 *
 * @remarks
 * Credit: [Stack Overflow](https://stackoverflow.com/a/50777192) (2021-03-14: modified / fixed to ignore unused groups).
 * This pattern handles optional protocols (`https?://`), optional subdomains (`www.`, `player.`), and various Vimeo URL structures:
 * - `vimeo.com/channels/…`
 * - `vimeo.com/groups/…/videos/…`
 * - `vimeo.com/video/…`
 * - `vimeo.com/…`
 */
export const vimeoUrlRegex =
  /^(?:https?:\/\/|\/\/)?(?:www\.|player\.)?vimeo\.com\/(?:channels\/(?:[\w-]+\/)?|groups\/[^/\s?#]+\/videos\/|video\/)?(\d+)(?=(?:[/?#]\S*)?(?:\r?\n)?$)/i;

/**
 * Extracts the numeric Vimeo video ID from a given URL.
 *
 * @param url - The Vimeo URL string.
 * @returns The extracted numeric ID, or an empty string if no match is found.
 * @throws If `url` length exceeds 1000 characters.
 *
 * @example
 * ```ts
 * const vimeoId = getVimeoIdFromUrl("https://vimeo.com/channels/staffpicks/134668506");
 * console.log(vimeoId); // "134668506"
 * ```
 */
export const getVimeoIdFromUrl = (url: string): string => {
  if (!url) return "";
  assertUrlLength(url);
  return url.match(vimeoUrlRegex)?.[1] ?? "";
};

// Anything looser would turn a page path such as `/134668506/settings` into a hash.
const vimeoHashRegex = /^[0-9a-f]{8,}$/i;

/**
 * Extracts the privacy hash that an unlisted Vimeo video carries in its URL.
 *
 * @remarks
 * Vimeo shares an unlisted video as `vimeo.com/<id>/<hash>`, and its player
 * as `player.vimeo.com/video/<id>?h=<hash>`. The player refuses to load the
 * video without the hash. Both forms are read; the URL fragment is not.
 *
 * @param url - The Vimeo URL string.
 * @returns The hash, or an empty string if the URL is not a Vimeo URL or carries no hash.
 * @throws If `url` length exceeds 1000 characters.
 *
 * @example
 * ```ts
 * const hash = getVimeoHashFromUrl("https://vimeo.com/123456789/0a1b2c3d4e?share=copy");
 * console.log(hash); // "0a1b2c3d4e"
 * ```
 */
export const getVimeoHashFromUrl = (url: string): string => {
  if (!url) return "";
  assertUrlLength(url);
  const match = url.match(vimeoUrlRegex);
  const id = match?.[1];
  if (!match || !id) return "";

  const idEnd = (match.index ?? 0) + match[0].lastIndexOf(id) + id.length;
  const [afterId = ""] = url
    .slice(idEnd)
    .replace(/\r?\n$/, "")
    .split("#");
  const queryStart = afterId.indexOf("?");
  const path = queryStart === -1 ? afterId : afterId.slice(0, queryStart);
  const query = queryStart === -1 ? "" : afterId.slice(queryStart + 1);

  const candidates = [
    path.match(/^\/([^/]+)\/?$/)?.[1] ?? "",
    new URLSearchParams(query).get("h") ?? "",
  ];
  return candidates.find((candidate) => vimeoHashRegex.test(candidate)) ?? "";
};

/**
 * Constructs an embeddable Vimeo URL from the given numeric video ID.
 *
 * @param id - The numeric Vimeo ID.
 * @param hash - The privacy hash of an unlisted video, as returned by {@link getVimeoHashFromUrl}. Omit it for a public video.
 * @returns A URL suitable for embedding in an `<iframe>`.
 *
 * @example
 * ```ts
 * const embedUrl = getVimeoEmbedUrlFromId("134668506");
 * console.log(embedUrl); // "https://player.vimeo.com/video/134668506"
 *
 * const unlistedEmbedUrl = getVimeoEmbedUrlFromId("123456789", "0a1b2c3d4e");
 * console.log(unlistedEmbedUrl); // "https://player.vimeo.com/video/123456789?h=0a1b2c3d4e"
 * ```
 */
export const getVimeoEmbedUrlFromId = (id: string, hash?: string): string =>
  hash
    ? `https://player.vimeo.com/video/${id}?h=${encodeURIComponent(hash)}`
    : `https://player.vimeo.com/video/${id}`;

/**
 * A provider implementation for Vimeo, conforming to the {@link EmbedProvider} interface.
 *
 * @remarks
 * - `canParseUrl()` uses {@link vimeoUrlRegex} to detect Vimeo URLs.
 * - `getIdFromUrl()` extracts the numeric ID from recognized Vimeo links, or `[id, hash]` for an unlisted video.
 * - `getEmbedUrlFromId()` builds an embeddable `<iframe>` URL for Vimeo.
 */
export const VimeoProvider: EmbedProvider = {
  /**
   * Determines if the given URL matches the Vimeo pattern.
   *
   * @param url - The URL string to test.
   * @returns `true` if the URL is recognized as Vimeo; otherwise `false`.
   */
  canParseUrl(url: string) {
    if (!url || !isWithinUrlLength(url)) return false;
    return vimeoUrlRegex.test(url);
  },

  /**
   * Builds an embeddable Vimeo URL from a numeric video ID.
   *
   * @param id - The numeric Vimeo ID.
   * @param args - The first arg may be the privacy hash of an unlisted video.
   * @returns A fully embeddable URL for use in `<iframe src="...">`.
   */
  getEmbedUrlFromId(id: string, ...args: unknown[]) {
    const hash = typeof args[0] === "string" ? args[0] : undefined;
    return getVimeoEmbedUrlFromId(id, hash);
  },

  /**
   * Extracts the Vimeo video ID from a recognized URL.
   *
   * @param url - The Vimeo URL.
   * @returns The numeric video ID, or `[id, hash]` when the URL carries the privacy hash of an unlisted video.
   */
  getIdFromUrl(url: string) {
    const id = getVimeoIdFromUrl(url);
    const hash = getVimeoHashFromUrl(url);
    return hash ? [id, hash] : id;
  },
  /** @inheritdoc */
  name: "Vimeo",
};
