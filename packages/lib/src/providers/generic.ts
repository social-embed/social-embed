/**
 * Checks whether a string is a syntactically valid `http:` or `https:` URL.
 *
 * @param url - Candidate URL string.
 * @returns `true` if `url` parses with `new URL()` and uses HTTP or HTTPS.
 *
 * @example
 * ```ts
 * isValidUrl("https://netlify.com/"); // => true
 * isValidUrl("not-a-url"); // => false
 * ```
 */
export const isValidUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch (_e) {
    return false;
  }
};
