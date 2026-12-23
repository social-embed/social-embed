/**
 * @license
 * See LICENSE. Copyright 2021- Tony Narlock, license MIT.
 *
 * This component is part of the @social-embed/wc package.
 */

import {
  getDailyMotionEmbedUrlFromId,
  getDailyMotionIdFromUrl,
  getEdPuzzleEmbedUrlFromId,
  getEdPuzzleIdFromUrl,
  getLoomEmbedUrlFromId,
  getLoomIdFromUrl,
  getProviderFromUrl, // returns an object with `.name` or undefined
  getSpotifyEmbedUrlFromIdAndType,
  getSpotifyIdAndTypeFromUrl,
  getVimeoEmbedUrlFromId,
  getVimeoHashFromUrl,
  getVimeoIdFromUrl,
  getWistiaEmbedUrlFromId,
  getWistiaIdFromUrl,
  getYouTubeEmbedUrlFromId,
  getYouTubeIdFromUrl,
  isValidUrl,
  isYouTubeShortsUrl,
  YOUTUBE_SHORTS_DIMENSIONS,
} from "@social-embed/lib";
import { html, LitElement, type TemplateResult } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";

/**
 * Represents dimension properties (width, height) as well as their unit-infused variations.
 */
export interface Dimensions {
  /**
   * The raw width setting (e.g. "560" or "100%").
   */
  width: string;

  /**
   * The raw height setting (e.g. "315" or "100%").
   */
  height: string;

  /**
   * The width with explicit units (e.g. "560px"), if needed.
   */
  widthWithUnits?: string;

  /**
   * The height with explicit units (e.g. "315px"), if needed.
   */
  heightWithUnits?: string;
}

/**
 * `<o-embed>` is a LitElement-based web component that automatically detects and
 * renders embeddable `<iframe>`s for media URLs, including YouTube, Vimeo, Spotify, etc.
 *
 * @remarks
 * - If the provided `url` is unrecognized, it falls back to a generic `<iframe>` if valid.
 * - If the `url` is syntactically invalid, it displays a short message: "No provider found."
 *
 * @slot - Optional slot for passing child content (rendered after the iframe).
 * @cssprop --social-embed-iframe-width - Overrides the rendered iframe width attribute.
 * @cssprop --social-embed-iframe-height - Overrides the rendered iframe height attribute.
 *
 * @example
 * ```html
 * <o-embed url="https://youtu.be/FTQbiNvZqaY"></o-embed>
 * ```
 */
export class OEmbedElement extends LitElement {
  /**
   * Reactive properties for the component.
   * Using static properties instead of decorators for CDN compatibility.
   */
  static properties = {
    allowfullscreen: { type: String },
    frameborder: { type: String },
    height: { type: String },
    title: { type: String },
    url: { type: String },
    width: { type: String },
  };

  /**
   * The URL or ID (if supported) for the embedded media.
   * Commonly points to a YouTube, Vimeo, or other recognized service link.
   */
  public url!: string;

  /**
   * A pass-through of the `width` attribute for the `<iframe>`.
   *
   * @defaultValue `"560"`
   */
  public width = "560";

  /**
   * A pass-through of the `height` attribute for the `<iframe>`.
   *
   * @defaultValue `"315"`
   */
  public height = "315";

  /**
   * A pass-through of the `frameborder` attribute, only used in certain embeds.
   *
   * @defaultValue `"0"`
   */
  public frameborder = "0";

  /**
   * Controls the "allowfullscreen" attribute on certain iframes (e.g. YouTube).
   * Passing anything other than `1`/`true` causes the attribute to be omitted.
   *
   * @defaultValue `"true"`
   */
  public allowfullscreen: string | boolean | undefined = "true";

  /**
   * An accessible title for the rendered `<iframe>`.
   * Auto-generated from the provider name if not set (e.g. "YouTube embed").
   * Falls back to "Embedded content" for unknown providers.
   */
  declare title: string;

  /**
   * Computes the iframe title: user-provided title > provider-based > generic fallback.
   */
  private getIframeTitle(): string {
    if (this.title) return this.title;
    if (this.provider) return `${this.provider.name} embed`;
    return "Embedded content";
  }

  /**
   * The matched provider object, determined by calling `getProviderFromUrl(this.url)`.
   * If the URL is recognized, `.name` will be a string like `"YouTube"`.
   */
  public provider:
    | {
        /** The recognized provider name (e.g., "YouTube", "Vimeo", "Spotify"). */
        name: string;
      }
    | undefined;

  /**
   * Creates a `<style>` block that sets width and height for the iframe based on
   * computed defaults. Called within the main `render()` logic.
   *
   * @returns The lit `<style>` template that sets up the container and iframe dimensions.
   */
  public instanceStyle(): TemplateResult {
    const { widthWithUnits, heightWithUnits } = this.getDefaultDimensions(
      this.provider,
    );
    return html`
      <style>
        :host {
          display: block;
          padding: 0;
          border: 0;
        }
        iframe {
          display: block;
          border: 0;
          width: var(--social-embed-iframe-width, ${widthWithUnits});
          height: var(--social-embed-iframe-height, ${heightWithUnits});
        }
      </style>
    `;
  }

  /**
   * Main LitElement render cycle method.
   * 1. Determines `provider` via `getProviderFromUrl(this.url)`.
   * 2. Chooses a specialized rendering function or fallback logic.
   *
   * @returns A lit template containing the correct `<iframe>` or an error message.
   */
  public render(): TemplateResult {
    const resolvedProvider = getProviderFromUrl(this.url);
    this.provider = resolvedProvider;

    // Return early if no URL was provided at all
    if (!this.url || this.url === "") {
      return html``;
    }

    let embedResult: TemplateResult;

    // If no recognized provider, fallback to a generic iframe or error message
    if (!resolvedProvider) {
      embedResult = isValidUrl(this.url)
        ? this.renderIframe() // fallback if the URL is syntactically valid
        : html`No provider found for ${this.url}`;
    } else {
      // Switch on provider.name to call the appropriate embed rendering method
      switch (resolvedProvider.name) {
        case "YouTube":
          embedResult = this.renderYouTube();
          break;
        case "Spotify":
          embedResult = this.renderSpotify();
          break;
        case "Vimeo":
          embedResult = this.renderVimeo();
          break;
        case "DailyMotion":
          embedResult = this.renderDailyMotion();
          break;
        case "EdPuzzle":
          embedResult = this.renderEdPuzzle();
          break;
        case "Wistia":
          embedResult = this.renderWistia();
          break;
        case "Loom":
          embedResult = this.renderLoom();
          break;
        default: {
          let embedUrl = "";
          try {
            const rawId = resolvedProvider.getIdFromUrl(this.url);
            if (Array.isArray(rawId)) {
              const [id, ...rest] = rawId;
              embedUrl = id
                ? resolvedProvider.getEmbedUrlFromId(id, ...rest)
                : "";
            } else {
              embedUrl = rawId ? resolvedProvider.getEmbedUrlFromId(rawId) : "";
            }
          } catch {
            embedUrl = "";
          }
          if (embedUrl && isValidUrl(embedUrl)) {
            const { width, height } = this.getDefaultDimensions(this.provider);
            embedResult = html`
              <iframe
                width="${width}"
                height="${height}"
                src="${embedUrl}"
                title="${this.getIframeTitle()}"
                frameborder=${ifDefined(this.frameborder)}
                allowfullscreen=${ifDefined(this.shouldAllowFullscreen())}
              ></iframe>
              <slot></slot>
            `;
          } else {
            embedResult = html`No provider found for ${this.url}`;
          }
          break;
        }
      }
    }

    return html`${this.instanceStyle()}${embedResult}`;
  }

  /**
   * Default dimension overrides for Spotify content.
   * Will be used if the user hasn't supplied their own `width`/`height`.
   */
  public static spotifyDefaultDimensions: Dimensions = {
    height: "352",
    heightWithUnits: "352px",
    width: "100%",
    widthWithUnits: "100%",
  };

  /**
   * Renders the `<iframe>` for a Spotify resource (track, album, playlist, artist, show, or episode).
   *
   * @remarks
   * Called automatically by {@link OEmbedElement.render} for recognized Spotify URLs and URIs.
   * Uses {@link getSpotifyIdAndTypeFromUrl} and {@link getSpotifyEmbedUrlFromIdAndType}, with
   * default dimensions from {@link OEmbedElement.spotifyDefaultDimensions} (`100%` × `352px`).
   *
   * @returns A lit template containing a Spotify `<iframe>` with `allow="encrypted-media"`.
   *
   * @example
   * ```html
   * <o-embed url="https://open.spotify.com/track/7Ca8EuTCyU3pjJR4TNOXqs"></o-embed>
   * ```
   */
  public renderSpotify(): TemplateResult {
    const [spotifyId, spotifyType] = getSpotifyIdAndTypeFromUrl(this.url);
    const url = getSpotifyEmbedUrlFromIdAndType(spotifyId, spotifyType);
    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        src="${url}"
        title="${this.getIframeTitle()}"
        width="${width}"
        frameborder=${ifDefined(
          this.frameborder ? this.frameborder : undefined,
        )}
        height="${height}"
        allowtransparency="true"
        allow="encrypted-media"
      ></iframe>
      <slot></slot>
    `;
  }

  /**
   * Computes dimension info for a recognized provider, possibly using specialized defaults
   * (e.g. Vimeo default is 640x268, EdPuzzle 470x404, etc.).
   *
   * @param providerObj - The object with `.name` for the matched provider, if any.
   * @returns A `Dimensions` object with `width`, `height`, and optional unit-converted fields.
   */
  public getDefaultDimensions(providerObj?: { name?: string }): Dimensions {
    const providerName = providerObj?.name ?? "";
    switch (providerName) {
      case "Vimeo":
        return this.calculateDefaultDimensions({
          defaults: OEmbedElement.vimeoDefaultDimensions,
        });
      case "DailyMotion":
        return this.calculateDefaultDimensions();
      case "EdPuzzle":
        return this.calculateDefaultDimensions({
          defaults: OEmbedElement.edPuzzleDefaultDimensions,
        });
      case "Wistia":
        return this.calculateDefaultDimensions({
          defaults: OEmbedElement.wistiaDefaultDimensions,
        });
      case "Loom":
        return this.calculateDefaultDimensions({
          defaults: OEmbedElement.loomDefaultDimensions,
        });
      case "Spotify":
        return this.calculateDefaultDimensions({
          defaults: OEmbedElement.spotifyDefaultDimensions,
        });
      case "YouTube":
        // Use portrait dimensions for Shorts URLs (unless user explicitly set dimensions)
        if (
          isYouTubeShortsUrl(this.url) &&
          !this.getAttribute("width") &&
          !this.getAttribute("height")
        ) {
          return this.calculateDefaultDimensions({
            defaults: OEmbedElement.youTubeShortsDefaultDimensions,
          });
        }
        return this.calculateDefaultDimensions();
      default:
        return this.calculateDefaultDimensions();
    }
  }

  /**
   * A helper that finalizes width & height, adding `px` if no unit is present.
   *
   * @param options - Optional `defaults` object specifying fallback width/height.
   * @returns A new `Dimensions` object with `widthWithUnits` and `heightWithUnits`.
   */
  public calculateDefaultDimensions(
    options: {
      defaults?: Dimensions;
    } = {},
  ): Dimensions {
    const { defaults } = options;
    const width = this.getAttribute("width") || defaults?.width || this.width;
    const widthWithUnits = width.match(/(px|%)/) ? width : `${width}px`;
    const height =
      this.getAttribute("height") || defaults?.height || this.height;
    const heightWithUnits = height.match(/(px|%)/) ? height : `${height}px`;

    return { height, heightWithUnits, width, widthWithUnits };
  }

  /**
   * Renders a DailyMotion `<iframe>` using the extracted ID from {@link getDailyMotionIdFromUrl}.
   *
   * @remarks
   * Called automatically by {@link OEmbedElement.render} for DailyMotion URLs.
   * Displays `"Could not find dailyMotionId in <url>"` if no ID can be extracted.
   *
   * @returns A lit template containing the DailyMotion `<iframe>` or an error message.
   *
   * @example
   * ```html
   * <o-embed url="https://www.dailymotion.com/video/x7znrd0"></o-embed>
   * ```
   */
  public renderDailyMotion(): TemplateResult {
    const dailyMotionId = getDailyMotionIdFromUrl(this.url);
    if (!dailyMotionId) {
      return html`Could not find dailyMotionId in ${this.url}`;
    }
    const url = getDailyMotionEmbedUrlFromId(dailyMotionId);

    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        width="${width}"
        height="${height}"
        src="${url}"
        title="${this.getIframeTitle()}"
        frameborder=${ifDefined(this.frameborder)}
        allow="autoplay; fullscreen; picture-in-picture"
        allowfullscreen=${ifDefined(this.shouldAllowFullscreen())}
        type="text/html"
      ></iframe>
      <slot></slot>
    `;
  }

  /**
   * Default dimension overrides for Vimeo content.
   */
  public static vimeoDefaultDimensions: Dimensions = {
    height: "268",
    heightWithUnits: "268px",
    width: "640",
    widthWithUnits: "640px",
  };

  /**
   * Renders a Vimeo `<iframe>` from a recognized Vimeo URL.
   *
   * @remarks
   * Called automatically by {@link OEmbedElement.render} for Vimeo URLs.
   * Uses {@link getVimeoIdFromUrl}, {@link getVimeoHashFromUrl}, and {@link getVimeoEmbedUrlFromId}
   * so unlisted video privacy hashes (`?h=...`) are preserved. Default dimensions come from
   * {@link OEmbedElement.vimeoDefaultDimensions} (`640` × `268px`).
   *
   * @returns A lit template containing a Vimeo `<iframe>` or an error message if no ID found.
   *
   * @example
   * ```html
   * <o-embed url="https://vimeo.com/134668506"></o-embed>
   * ```
   */
  public renderVimeo(): TemplateResult {
    const vimeoId = getVimeoIdFromUrl(this.url);
    if (!vimeoId) {
      return html`Could not find vimeoId in ${this.url}`;
    }
    const url = getVimeoEmbedUrlFromId(vimeoId, getVimeoHashFromUrl(this.url));

    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        width="${width}"
        height="${height}"
        src="${url}"
        title="${this.getIframeTitle()}"
        frameborder=${ifDefined(this.frameborder)}
        allow="autoplay; fullscreen; picture-in-picture"
        allowfullscreen=${ifDefined(this.shouldAllowFullscreen())}
      ></iframe>
      <slot></slot>
    `;
  }

  /**
   * Default dimension overrides for YouTube Shorts (`347` × `616px`, 9:16 portrait aspect ratio).
   * Mirrors {@link YOUTUBE_SHORTS_DIMENSIONS}.
   */
  public static youTubeShortsDefaultDimensions: Dimensions = {
    height: String(YOUTUBE_SHORTS_DIMENSIONS.height),
    heightWithUnits: `${YOUTUBE_SHORTS_DIMENSIONS.height}px`,
    width: String(YOUTUBE_SHORTS_DIMENSIONS.width),
    widthWithUnits: `${YOUTUBE_SHORTS_DIMENSIONS.width}px`,
  };

  /**
   * Renders a YouTube `<iframe>` from a recognized YouTube URL.
   *
   * @remarks
   * Called automatically by {@link OEmbedElement.render} for YouTube watch, `youtu.be`, and Shorts URLs.
   * Uses {@link getYouTubeIdFromUrl} and {@link getYouTubeEmbedUrlFromId}. Shorts URLs switch to
   * {@link OEmbedElement.youTubeShortsDefaultDimensions} (`347` × `616px`) when neither `width` nor
   * `height` is set explicitly.
   *
   * @returns A lit template containing a YouTube `<iframe>`, or an empty template if no ID is found.
   *
   * @example
   * ```html
   * <o-embed url="https://youtu.be/FTQbiNvZqaY"></o-embed>
   * ```
   *
   * @example
   * ```html
   * <o-embed url="https://www.youtube.com/shorts/eWasNsSa42s"></o-embed>
   * ```
   */
  public renderYouTube(): TemplateResult {
    const youtubeId = getYouTubeIdFromUrl(this.url);
    if (!youtubeId) {
      return html``;
    }
    const youtubeUrl = getYouTubeEmbedUrlFromId(youtubeId);

    // Use Shorts dimensions if this is a Shorts URL and user hasn't explicitly set dimensions
    const isShorts = isYouTubeShortsUrl(this.url);
    const useShortsDimensions =
      isShorts && !this.getAttribute("width") && !this.getAttribute("height");

    const width = useShortsDimensions
      ? OEmbedElement.youTubeShortsDefaultDimensions.width
      : this.width;
    const height = useShortsDimensions
      ? OEmbedElement.youTubeShortsDefaultDimensions.height
      : this.height;

    return html`
      <iframe
        width="${width}"
        height="${height}"
        src="${youtubeUrl}"
        title="${this.getIframeTitle()}"
        frameborder=${ifDefined(this.frameborder)}
        allowfullscreen=${ifDefined(this.shouldAllowFullscreen())}
      ></iframe>
      <slot></slot>
    `;
  }

  /**
   * Renders a generic `<iframe>` for valid but unrecognized URLs.
   *
   * @remarks
   * Called by {@link OEmbedElement.render} when {@link getProviderFromUrl} returns `undefined` and
   * {@link isValidUrl} returns `true`. Sets `sandbox="allow-scripts allow-same-origin allow-popups"`
   * and `referrerpolicy="no-referrer"`. Target sites that send `X-Frame-Options` or restrictive
   * `frame-ancestors` CSP headers will block framing in the browser.
   *
   * @returns A lit template containing a sandboxed generic `<iframe>`.
   *
   * @example
   * ```html
   * <o-embed url="https://netlify.com/"></o-embed>
   * ```
   */
  public renderIframe(): TemplateResult {
    const { width, height } = this.getDefaultDimensions(this.provider);
    return html`
      <iframe
        width="${width}"
        height="${height}"
        src="${this.url}"
        title="${this.getIframeTitle()}"
        frameborder=${ifDefined(this.frameborder)}
        sandbox="allow-scripts allow-same-origin allow-popups"
        referrerpolicy="no-referrer"
      ></iframe>
      <slot></slot>
    `;
  }

  /**
   * Default dimension overrides for EdPuzzle content.
   */
  public static edPuzzleDefaultDimensions: Dimensions = {
    height: "404",
    heightWithUnits: "404px",
    width: "470",
    widthWithUnits: "470px",
  };

  /**
   * Renders an EdPuzzle `<iframe>` from a recognized EdPuzzle URL.
   *
   * @remarks
   * Called automatically by {@link OEmbedElement.render} for EdPuzzle URLs.
   * Uses {@link getEdPuzzleIdFromUrl} and {@link getEdPuzzleEmbedUrlFromId} with default
   * dimensions from {@link OEmbedElement.edPuzzleDefaultDimensions} (`470` × `404px`).
   *
   * @returns A lit template containing an EdPuzzle `<iframe>`, or an error message if no ID is found.
   *
   * @example
   * ```html
   * <o-embed url="https://edpuzzle.com/media/614e043c70f76141bae09d68"></o-embed>
   * ```
   */
  public renderEdPuzzle(): TemplateResult {
    if (!this.url) {
      return html`No url found for embed`;
    }
    const embedId = getEdPuzzleIdFromUrl(this.url);
    if (!embedId) {
      return html`No ID found for ${this.url}`;
    }

    const embedUrl = getEdPuzzleEmbedUrlFromId(embedId);
    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        width="${width}"
        height="${height}"
        src="${embedUrl}"
        title="${this.getIframeTitle()}"
        frameborder=${ifDefined(this.frameborder)}
        allowfullscreen=${ifDefined(this.shouldAllowFullscreen())}
      ></iframe>
      <slot></slot>
    `;
  }

  /**
   * Default dimension overrides for Wistia content.
   */
  public static wistiaDefaultDimensions: Dimensions = {
    height: "404",
    heightWithUnits: "404px",
    width: "470",
    widthWithUnits: "470px",
  };

  /**
   * Renders a Wistia `<iframe>` from a recognized Wistia URL.
   *
   * @remarks
   * Called automatically by {@link OEmbedElement.render} for Wistia `wistia.com`, account
   * subdomain, `fast.wistia.net`, and `wi.st` URLs. Uses {@link getWistiaIdFromUrl} and
   * {@link getWistiaEmbedUrlFromId} with default dimensions from
   * {@link OEmbedElement.wistiaDefaultDimensions} (`470` × `404px`).
   *
   * @returns A lit template containing a Wistia `<iframe>`, or an error message if no ID is found.
   *
   * @example
   * ```html
   * <o-embed url="https://support.wistia.com/medias/26sk4lmiix"></o-embed>
   * ```
   */
  public renderWistia(): TemplateResult {
    if (!this.url) {
      return html`No url found for embed`;
    }
    const embedId = getWistiaIdFromUrl(this.url);
    if (!embedId) {
      return html`No ID found for ${this.url}`;
    }

    const embedUrl = getWistiaEmbedUrlFromId(embedId);
    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        width="${width}"
        height="${height}"
        src="${embedUrl}"
        title="${this.getIframeTitle()}"
        frameborder=${ifDefined(this.frameborder)}
        allowfullscreen=${ifDefined(this.shouldAllowFullscreen())}
      ></iframe>
      <slot></slot>
    `;
  }

  /**
   * Default dimension overrides for Loom content.
   */
  public static loomDefaultDimensions: Dimensions = {
    height: "404",
    heightWithUnits: "404px",
    width: "470",
    widthWithUnits: "470px",
  };

  /**
   * Renders a Loom `<iframe>` from a recognized Loom URL.
   *
   * @remarks
   * Called automatically by {@link OEmbedElement.render} for Loom share URLs.
   * Uses {@link getLoomIdFromUrl} and {@link getLoomEmbedUrlFromId} with default dimensions
   * from {@link OEmbedElement.loomDefaultDimensions} (`470` × `404px`).
   *
   * @returns A lit template containing a Loom `<iframe>`, or an error message if no ID is found.
   *
   * @example
   * ```html
   * <o-embed url="https://www.loom.com/share/6670e3eba3c84dc09ada8306c7138075"></o-embed>
   * ```
   */
  public renderLoom(): TemplateResult {
    if (!this.url) {
      return html`No url found for embed`;
    }
    const embedId = getLoomIdFromUrl(this.url);
    if (!embedId) {
      return html`No ID found for ${this.url}`;
    }

    const embedUrl = getLoomEmbedUrlFromId(embedId);
    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        width="${width}"
        height="${height}"
        src="${embedUrl}"
        title="${this.getIframeTitle()}"
        frameborder=${ifDefined(this.frameborder)}
        allowfullscreen=${ifDefined(this.shouldAllowFullscreen())}
      ></iframe>
      <slot></slot>
    `;
  }

  /**
   * Helper function to decide if `allowfullscreen="true"` should be set.
   *
   * @returns `true` if the user supplied `allowfullscreen` as `""`, `"true"`, `true`, or `"1"`;
   * otherwise `undefined`.
   */
  private shouldAllowFullscreen(): true | undefined {
    return this.allowfullscreen === "" ||
      this.allowfullscreen === "true" ||
      this.allowfullscreen === true ||
      this.allowfullscreen === "1"
      ? true
      : undefined;
  }
}

// Register the custom element (decorator-free for CDN compatibility)
if (!customElements.get("o-embed")) {
  customElements.define("o-embed", OEmbedElement);
}

declare global {
  interface HTMLElementTagNameMap {
    /** Provides recognition in TS for the <o-embed> element. */
    "o-embed": OEmbedElement;
  }

  // If you're using JSX/TSX, include a declaration for the custom element:
  namespace JSX {
    interface IntrinsicElements {
      "o-embed": Partial<OEmbedElement>;
    }
  }
}
