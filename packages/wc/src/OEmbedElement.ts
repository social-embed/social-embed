/**
 * @license
 * See LICENSE. Copyright 2021- Tony Narlock, license MIT.
 *
 * This component is part of the @social-embed/wc package.
 */

import {
  defaultRegistry,
  type EmbedProvider,
  EmbedProviderRegistry,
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
  type ProviderDimensions,
  resolveProviderEmbedUrl,
  YOUTUBE_SHORTS_DIMENSIONS,
} from "@social-embed/lib";
import {
  html,
  LitElement,
  type ReactiveController,
  type ReactiveControllerHost,
  type TemplateResult,
} from "lit";
import { ifDefined } from "lit/directives/if-defined.js";

class RegistryController implements ReactiveController {
  private host: ReactiveControllerHost;
  private unsubscribe?: () => void;
  private _lastVersion = defaultRegistry.version;

  constructor(host: ReactiveControllerHost) {
    this.host = host;
    host.addController(this);
  }

  hostConnected(): void {
    this.unsubscribe?.();
    this.unsubscribe = defaultRegistry.subscribe(() => {
      this._lastVersion = defaultRegistry.version;
      this.host.requestUpdate();
    });
    if (defaultRegistry.version !== this._lastVersion) {
      this._lastVersion = defaultRegistry.version;
      this.host.requestUpdate();
    }
  }

  hostDisconnected(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
  }
}

export {
  defaultRegistry,
  type EmbedProvider,
  EmbedProviderRegistry,
  type ProviderDimensions,
};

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
 * Event detail emitted by `<o-embed>` guard lifecycle events
 * (`o-embed-activate` and `o-embed-lock`).
 */
export interface OEmbedGuardEventDetail {
  /** The recognized provider name, if any. */
  provider?: string;
  /** The configured embed URL. */
  url?: string;
}

/**
 * `<o-embed>` is a LitElement-based web component that automatically detects and
 * renders embeddable `<iframe>`s for media URLs, including YouTube, Vimeo, Spotify, etc.
 *
 * @remarks
 * - If the provided `url` is unrecognized, it falls back to a generic `<iframe>` if valid.
 * - If the `url` is syntactically invalid, it displays a short message: "No provider found."
 * - Interaction guard is opt-in via `activation="click"`; default `<o-embed>` embeds stay
 *   immediately interactive.
 *
 * @slot - Optional slot for passing child content (rendered after the iframe).
 * @csspart iframe - The rendered iframe element.
 * @cssstate locked - Present when `activation="click"` and pointer interaction is locked.
 * @cssstate interactive - Present when `activation="click"` and pointer interaction is unlocked.
 * @cssprop --social-embed-iframe-width - Overrides the rendered iframe width.
 * @cssprop --social-embed-iframe-height - Overrides the rendered iframe height.
 * @cssprop --social-embed-guard-outline - Outline used on `:focus-visible` while guarded.
 * @cssprop --social-embed-guard-outline-offset - Outline offset used on `:focus-visible`.
 * @fires o-embed-activate - Fired when a guarded embed transitions to interactive state.
 * @fires o-embed-lock - Fired when a guarded embed transitions back to locked state.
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
    activation: { reflect: true, type: String },
    allowfullscreen: { type: String },
    frameborder: { type: String },
    height: { noAccessor: true, type: String },
    title: { type: String },
    url: { type: String },
    width: { noAccessor: true, type: String },
  };

  /**
   * Opt-in interaction guard mode. Defaults to immediate interaction (`undefined`).
   * Set to `"click"` to lock iframe pointer events until activated by click, `Enter`, or `Space`.
   */
  public activation: "click" | "immediate" | undefined;

  /**
   * The URL or ID (if supported) for the embedded media.
   * Commonly points to a YouTube, Vimeo, or other recognized service link.
   */
  public url!: string;

  private _width = "560";
  private _hasExplicitWidth = false;
  private _height = "315";
  private _hasExplicitHeight = false;

  /**
   * A pass-through of the `width` attribute for the `<iframe>`.
   *
   * @defaultValue `"560"`
   */
  public get width(): string {
    return this._width;
  }

  public set width(value: string) {
    const old = this._width;
    const oldExplicit = this._hasExplicitWidth;
    const normalized = value ?? "";
    this._hasExplicitWidth = normalized !== "";
    this._width = normalized || "560";
    if (old !== this._width || oldExplicit !== this._hasExplicitWidth) {
      this.requestUpdate("width", old);
    }
  }

  /**
   * A pass-through of the `height` attribute for the `<iframe>`.
   *
   * @defaultValue `"315"`
   */
  public get height(): string {
    return this._height;
  }

  public set height(value: string) {
    const old = this._height;
    const oldExplicit = this._hasExplicitHeight;
    const normalized = value ?? "";
    this._hasExplicitHeight = normalized !== "";
    this._height = normalized || "315";
    if (old !== this._height || oldExplicit !== this._hasExplicitHeight) {
      this.requestUpdate("height", old);
    }
  }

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
  public provider: EmbedProvider | undefined;

  private static readonly DRAG_THRESHOLD_PX = 5;

  private internals?: ElementInternals;
  private _interactive = false;
  private _renderedIframeSrc: string | null = null;
  private _managedAria = false;
  private _managedTabIndex = false;
  private _outsideListenerAttached = false;
  private _pointerDownPos: { x: number; y: number } | null = null;
  private _pointerDragged = false;

  public constructor() {
    super();
    new RegistryController(this);
    if (typeof this.attachInternals === "function") {
      try {
        this.internals = this.attachInternals();
      } catch {
        this.internals = undefined;
      }
    }
  }

  private resolveEmbedUrl(
    providerName: string | undefined,
    fallback: () => string,
  ): string {
    const provider =
      this.provider && (!providerName || this.provider.name === providerName)
        ? this.provider
        : undefined;
    if (provider) {
      let resolved = "";
      try {
        resolved = resolveProviderEmbedUrl(provider, this.url);
      } catch {
        resolved = "";
      }
      return resolved && isValidUrl(resolved) ? resolved : "";
    }
    let fallbackUrl = "";
    try {
      fallbackUrl = fallback();
    } catch {
      fallbackUrl = "";
    }
    return fallbackUrl && isValidUrl(fallbackUrl) ? fallbackUrl : "";
  }

  /**
   * Whether the iframe is currently interactive. Always `true` unless
   * `activation="click"` is set on a rendered iframe embed and it is locked.
   */
  public get isInteractive(): boolean {
    return !this.isGuardActive() || this._interactive;
  }

  /**
   * Attaches guard pointer, drag, click, and keyboard listeners and syncs the
   * initial `:state(locked)` / `:state(interactive)` state.
   */
  public override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener("pointerdown", this.handleHostPointerDown);
    this.addEventListener("pointermove", this.handleHostPointerMove);
    this.addEventListener("dragstart", this.handleHostDragStart);
    this.addEventListener("click", this.handleHostClick);
    this.addEventListener("keydown", this.handleHostKeyDown);
    this.syncGuardState();
  }

  /**
   * Removes guard listeners, resets interactive state, and detaches any active
   * outside-pointer listener.
   */
  public override disconnectedCallback(): void {
    this.removeEventListener("pointerdown", this.handleHostPointerDown);
    this.removeEventListener("pointermove", this.handleHostPointerMove);
    this.removeEventListener("dragstart", this.handleHostDragStart);
    this.removeEventListener("click", this.handleHostClick);
    this.removeEventListener("keydown", this.handleHostKeyDown);
    this.clearInteractiveState();
    this._renderedIframeSrc = null;
    this._pointerDownPos = null;
    this._pointerDragged = false;
    this.detachOutsidePointerListener();
    super.disconnectedCallback();
  }

  protected override updated(
    changedProperties: Map<PropertyKey, unknown>,
  ): void {
    super.updated(changedProperties);
    const currentSrc =
      this.shadowRoot?.querySelector("iframe")?.getAttribute("src") ?? null;
    const srcChanged =
      this._renderedIframeSrc !== null &&
      currentSrc !== this._renderedIframeSrc;
    this._renderedIframeSrc = currentSrc;
    if (
      (changedProperties.has("activation") && !this.isGuardEnabled()) ||
      changedProperties.has("url") ||
      srcChanged ||
      !this.isGuardActive()
    ) {
      this.clearInteractiveState();
      return;
    }
    this.syncGuardState();
  }

  /**
   * Unlocks pointer interaction on a guarded (`activation="click"`) embed and
   * emits a bubbling, composed `o-embed-activate` event.
   */
  public activate(): void {
    if (!this.isGuardActive() || this._interactive) return;
    this._interactive = true;
    this.syncGuardState();
    this.dispatchEvent(
      new CustomEvent<OEmbedGuardEventDetail>("o-embed-activate", {
        bubbles: true,
        composed: true,
        detail: {
          provider: this.provider?.name,
          url: this.url,
        },
      }),
    );
  }

  /**
   * Re-locks pointer interaction on a guarded (`activation="click"`) embed and
   * emits a bubbling, composed `o-embed-lock` event.
   */
  public lock(): void {
    if (!this.isGuardActive() || !this._interactive) return;
    this.clearInteractiveState();
  }

  private clearInteractiveState(): void {
    const wasInteractive = this._interactive;
    this._interactive = false;
    this.syncGuardState();
    if (!wasInteractive) return;
    this.dispatchEvent(
      new CustomEvent<OEmbedGuardEventDetail>("o-embed-lock", {
        bubbles: true,
        composed: true,
        detail: {
          provider: this.provider?.name,
          url: this.url,
        },
      }),
    );
  }

  private isGuardEnabled(): boolean {
    return this.activation === "click";
  }

  private hasRenderedIframe(): boolean {
    return Boolean(this.shadowRoot?.querySelector("iframe"));
  }

  private isGuardActive(): boolean {
    return this.isGuardEnabled() && this.hasRenderedIframe();
  }

  private syncGuardState(): void {
    const guarded = this.isGuardActive();
    const states = this.internals?.states;

    if (states && typeof states.add === "function") {
      if (guarded) {
        if (this._interactive) {
          states.delete("locked");
          states.add("interactive");
        } else {
          states.delete("interactive");
          states.add("locked");
        }
      } else {
        states.delete("locked");
        states.delete("interactive");
      }
    }

    if (this.internals) {
      const hasRole = "role" in this.internals;
      const hasAriaLabel = "ariaLabel" in this.internals;
      if (guarded) {
        const title = this.getIframeTitle();
        if (hasRole) {
          this.internals.role = "group";
        }
        if (hasAriaLabel) {
          this.internals.ariaLabel = this._interactive
            ? `${title} interactive (click outside or press Escape to lock)`
            : `${title} locked (click or press Enter or Space to interact)`;
        }
      } else if (this._managedAria) {
        if (hasRole) {
          this.internals.role = null;
        }
        if (hasAriaLabel) {
          this.internals.ariaLabel = null;
        }
      }
      this._managedAria = guarded;
    }

    if (guarded) {
      if (!this.hasAttribute("tabindex")) {
        this.setAttribute("tabindex", "0");
        this._managedTabIndex = true;
      }
    } else if (this._managedTabIndex) {
      this.removeAttribute("tabindex");
      this._managedTabIndex = false;
    }

    if (guarded && this._interactive && this.isConnected) {
      this.attachOutsidePointerListener();
    } else {
      this.detachOutsidePointerListener();
    }
  }

  private attachOutsidePointerListener(): void {
    if (this._outsideListenerAttached || typeof document === "undefined") {
      return;
    }
    document.addEventListener(
      "pointerdown",
      this.handleOutsidePointerDown,
      true,
    );
    this._outsideListenerAttached = true;
  }

  private detachOutsidePointerListener(): void {
    if (!this._outsideListenerAttached || typeof document === "undefined") {
      return;
    }
    document.removeEventListener(
      "pointerdown",
      this.handleOutsidePointerDown,
      true,
    );
    this._outsideListenerAttached = false;
  }

  private readonly handleOutsidePointerDown = (event: PointerEvent): void => {
    if (!this.isGuardActive() || !this._interactive) return;
    if (!event.composedPath().includes(this)) {
      this.lock();
    }
  };

  private readonly handleHostPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) {
      this._pointerDownPos = null;
      this._pointerDragged = false;
      return;
    }
    this._pointerDownPos = { x: event.clientX, y: event.clientY };
    this._pointerDragged = false;
  };

  private readonly handleHostPointerMove = (event: PointerEvent): void => {
    if (!this._pointerDownPos || this._pointerDragged) return;
    const distance = Math.hypot(
      event.clientX - this._pointerDownPos.x,
      event.clientY - this._pointerDownPos.y,
    );
    if (distance >= OEmbedElement.DRAG_THRESHOLD_PX) {
      this._pointerDragged = true;
    }
  };

  private readonly handleHostDragStart = (): void => {
    this._pointerDragged = true;
  };

  private isSlottedLightDomEvent(event: Event): boolean {
    const path = event.composedPath();
    const first = path[0];
    if (!(first instanceof Node)) return false;
    return first !== this && !this.shadowRoot?.contains(first);
  }

  private readonly handleHostClick = (event: MouseEvent): void => {
    const wasDragged = this._pointerDragged;
    this._pointerDownPos = null;
    this._pointerDragged = false;
    if (
      !this.isGuardActive() ||
      this._interactive ||
      event.defaultPrevented ||
      event.button !== 0 ||
      wasDragged ||
      this.isSlottedLightDomEvent(event)
    ) {
      return;
    }
    this.activate();
  };

  private readonly handleHostKeyDown = (event: KeyboardEvent): void => {
    if (!this.isGuardActive() || event.defaultPrevented) return;
    const hasModifier =
      event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
    if (
      (event.key === "Enter" || event.key === " ") &&
      !hasModifier &&
      !this._interactive &&
      !this.isSlottedLightDomEvent(event)
    ) {
      event.preventDefault();
      this.activate();
    } else if (event.key === "Escape" && this._interactive) {
      event.preventDefault();
      this.lock();
    }
  };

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
    const widthPxMatch = widthWithUnits?.match(/^(\d+(?:\.\d+)?)px$/);
    const heightPxMatch = heightWithUnits?.match(/^(\d+(?:\.\d+)?)px$/);
    const iframeHeightFallback =
      widthPxMatch && heightPxMatch ? "auto" : heightWithUnits;
    const iframeAspectRatio =
      widthPxMatch && heightPxMatch
        ? `${widthPxMatch[1]} / ${heightPxMatch[1]}`
        : "auto";
    return html`
      <style>
        :host {
          display: block;
          padding: 0;
          border: 0;
          white-space: normal;
        }
        :host(:state(locked)) {
          cursor: pointer;
        }
        :host(:state(locked)) iframe {
          pointer-events: none;
        }
        :host(:state(interactive)) iframe {
          pointer-events: auto;
        }
        :host(:state(locked):focus-visible),
        :host(:state(interactive):focus-visible) {
          outline: var(--social-embed-guard-outline, 2px solid Highlight);
          outline-offset: var(--social-embed-guard-outline-offset, 2px);
        }
        iframe {
          display: block;
          border: 0;
          max-width: 100%;
          width: var(--social-embed-iframe-width, ${widthWithUnits});
          height: var(--social-embed-iframe-height, ${iframeHeightFallback});
          aspect-ratio: ${iframeAspectRatio};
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
          const embedUrl = this.resolveEmbedUrl(undefined, () => "");
          if (embedUrl) {
            const { width, height } = this.getDefaultDimensions(this.provider);
            embedResult = html`
              <iframe
                part="iframe"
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
    const url = this.resolveEmbedUrl("Spotify", () => {
      const [spotifyId, spotifyType] = getSpotifyIdAndTypeFromUrl(this.url);
      return spotifyId
        ? getSpotifyEmbedUrlFromIdAndType(spotifyId, spotifyType)
        : "";
    });
    if (!url) {
      return html`No provider found for ${this.url}`;
    }
    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        part="iframe"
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
  public getDefaultDimensions(providerObj?: {
    name?: string;
    defaultDimensions?: ProviderDimensions;
  }): Dimensions {
    const customDimensions = providerObj?.defaultDimensions;
    if (customDimensions) {
      const { width, height } = customDimensions;
      return this.calculateDefaultDimensions({
        defaults: { height, width },
      });
    }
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
          !this._hasExplicitWidth &&
          !this._hasExplicitHeight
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
    const width = this._hasExplicitWidth
      ? this._width
      : (defaults?.width ?? this._width);
    const widthWithUnits = /[a-z%]$/i.test(width) ? width : `${width}px`;
    const height = this._hasExplicitHeight
      ? this._height
      : (defaults?.height ?? this._height);
    const heightWithUnits = /[a-z%]$/i.test(height) ? height : `${height}px`;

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
    const url = this.resolveEmbedUrl("DailyMotion", () => {
      const dailyMotionId = getDailyMotionIdFromUrl(this.url);
      return dailyMotionId ? getDailyMotionEmbedUrlFromId(dailyMotionId) : "";
    });
    if (!url) {
      return this.provider
        ? html`No provider found for ${this.url}`
        : html`Could not find dailyMotionId in ${this.url}`;
    }

    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        part="iframe"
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
    const url = this.resolveEmbedUrl("Vimeo", () => {
      const vimeoId = getVimeoIdFromUrl(this.url);
      return vimeoId
        ? getVimeoEmbedUrlFromId(vimeoId, getVimeoHashFromUrl(this.url))
        : "";
    });
    if (!url) {
      return this.provider
        ? html`No provider found for ${this.url}`
        : html`Could not find vimeoId in ${this.url}`;
    }

    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        part="iframe"
        width="${width}"
        height="${height}"
        src="${url}"
        title="${this.getIframeTitle()}"
        frameborder=${ifDefined(this.frameborder)}
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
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
    const youtubeUrl = this.resolveEmbedUrl("YouTube", () => {
      const youtubeId = getYouTubeIdFromUrl(this.url);
      return youtubeId ? getYouTubeEmbedUrlFromId(youtubeId) : "";
    });
    if (!youtubeUrl) {
      return this.provider ? html`No provider found for ${this.url}` : html``;
    }

    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        part="iframe"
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
        part="iframe"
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
    const embedUrl = this.resolveEmbedUrl("EdPuzzle", () => {
      const embedId = getEdPuzzleIdFromUrl(this.url);
      return embedId ? getEdPuzzleEmbedUrlFromId(embedId) : "";
    });
    if (!embedUrl) {
      return this.provider
        ? html`No provider found for ${this.url}`
        : html`No ID found for ${this.url}`;
    }

    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        part="iframe"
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
    const embedUrl = this.resolveEmbedUrl("Wistia", () => {
      const embedId = getWistiaIdFromUrl(this.url);
      return embedId ? getWistiaEmbedUrlFromId(embedId) : "";
    });
    if (!embedUrl) {
      return this.provider
        ? html`No provider found for ${this.url}`
        : html`No ID found for ${this.url}`;
    }

    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        part="iframe"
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
    const embedUrl = this.resolveEmbedUrl("Loom", () => {
      const embedId = getLoomIdFromUrl(this.url);
      return embedId ? getLoomEmbedUrlFromId(embedId) : "";
    });
    if (!embedUrl) {
      return this.provider
        ? html`No provider found for ${this.url}`
        : html`No ID found for ${this.url}`;
    }

    const { width, height } = this.getDefaultDimensions(this.provider);

    return html`
      <iframe
        part="iframe"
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
if (typeof customElements !== "undefined" && !customElements.get("o-embed")) {
  customElements.define("o-embed", OEmbedElement);
}

declare global {
  interface HTMLElementEventMap {
    "o-embed-activate": CustomEvent<OEmbedGuardEventDetail>;
    "o-embed-lock": CustomEvent<OEmbedGuardEventDetail>;
  }
  interface HTMLElementTagNameMap {
    /** Provides recognition in TS for the <o-embed> element. */
    "o-embed": OEmbedElement;
  }
}
