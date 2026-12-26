/**
 * Default iframe width and height pair for an {@link EmbedProvider}.
 *
 * @public
 */
export interface ProviderDimensions {
  /** Default iframe width (for example `"560"` or `"100%"`). */
  readonly width: string;
  /** Default iframe height (for example `"315"` or `"352"`). */
  readonly height: string;
}

/**
 * A typed interface for each Provider.
 *
 * @remarks
 * Implement this interface for each service you want to support — for instance,
 * YouTube, Vimeo, or any custom embed provider.
 *
 * @public
 */
export interface EmbedProvider {
  /**
   * A unique, descriptive name for the provider (e.g. "YouTube").
   */
  readonly name: string;

  /**
   * Optional default iframe dimensions applied when no explicit `width`/`height`
   * attribute or property is set.
   */
  readonly defaultDimensions?: ProviderDimensions;

  /**
   * Determines whether the provider can handle a particular URL string.
   *
   * @param url - The URL to analyze.
   * @returns `true` if this provider recognizes the URL, else `false`.
   */
  canParseUrl(url: string): boolean;

  /**
   * Extracts the relevant ID(s) from the URL.
   *
   * @param url - The URL to parse.
   * @returns A string or array of strings representing IDs or parameters needed
   *          to build the embed URL. Spotify returns `[id, type]`, and Vimeo
   *          returns `[id, hash]` for an unlisted video.
   */
  getIdFromUrl(url: string): string | string[];

  /**
   * Builds the embed URL from an ID plus optional arguments.
   *
   * @param id - The primary ID or key.
   * @param args - Optional extra arguments. For instance, Spotify may accept a `type` param (album, track, etc.).
   * @returns An iframe-friendly URL for embedding.
   */
  getEmbedUrlFromId(id: string, ...args: unknown[]): string;
}

const MAX_URL_LENGTH = 1000;

/** @internal */
export const isWithinUrlLength = (url: string): boolean =>
  typeof url === "string" && url.length <= MAX_URL_LENGTH;

/** @internal */
export const assertUrlLength = (url: string): void => {
  if (typeof url !== "string") {
    throw new TypeError("URL must be a string");
  }
  if (url.length > MAX_URL_LENGTH) {
    throw new Error("URL too long");
  }
};
