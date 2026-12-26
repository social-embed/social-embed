import type { EmbedProvider } from "./provider.js";
import { DailyMotionProvider } from "./providers/dailymotion.js";
import { EdPuzzleProvider } from "./providers/edpuzzle.js";
import { LoomProvider } from "./providers/loom.js";
import { SpotifyProvider } from "./providers/spotify.js";
import { VimeoProvider } from "./providers/vimeo.js";
import { WistiaProvider } from "./providers/wistia.js";
import { YouTubeProvider } from "./providers/youtube.js";

/**
 * Registry class for managing a collection of {@link EmbedProvider} instances.
 *
 * @remarks
 * This class allows you to register multiple providers, then discover which provider
 * can parse a particular URL. You can also retrieve a provider by its name.
 *
 * @public
 */
export class EmbedProviderRegistry {
  /**
   * Internal map storing each provider by name.
   *
   * @privateRemarks
   * We map `provider.name` -> `EmbedProvider`.
   */
  private providers: Map<string, EmbedProvider>;
  private listeners: Set<() => void>;
  private _version = 0;

  /**
   * Creates an instance of {@link EmbedProviderRegistry}.
   */
  constructor() {
    this.providers = new Map();
    this.listeners = new Set();
  }

  /**
   * Monotonic counter incremented on every `register()` call and every
   * `unregister()` call that removes a provider.
   */
  get version(): number {
    return this._version;
  }

  /**
   * Subscribes to provider registration and removal changes.
   *
   * @param listener - Callback invoked whenever a provider is registered or removed.
   * @returns A function that unsubscribes the listener.
   */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this._version++;
    const errors: unknown[] = [];
    for (const listener of Array.from(this.listeners)) {
      if (!this.listeners.has(listener)) continue;
      try {
        listener();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length === 1) {
      throw errors[0];
    }
    if (errors.length > 1) {
      throw new AggregateError(
        errors,
        "Multiple registry subscriber listeners threw",
      );
    }
  }

  /**
   * Registers a provider.
   *
   * @remarks
   * If a provider with the same name is already present, it will be overwritten.
   *
   * @param provider - The {@link EmbedProvider} instance to register.
   */
  register(provider: EmbedProvider) {
    this.providers.set(provider.name, provider);
    this.notify();
  }

  /**
   * Removes a registered provider by name.
   *
   * @param name - A provider’s `name` property.
   * @returns `true` if a provider was removed, or `false` if none matched.
   */
  unregister(name: string): boolean {
    const deleted = this.providers.delete(name);
    if (deleted) {
      this.notify();
    }
    return deleted;
  }

  /**
   * Lists all registered providers.
   *
   * @returns An array of all currently registered {@link EmbedProvider} instances.
   */
  listProviders(): EmbedProvider[] {
    return Array.from(this.providers.values());
  }

  /**
   * Retrieves a provider by name.
   *
   * @param name - A provider’s `name` property.
   * @returns The matching {@link EmbedProvider}, or `undefined` if not found.
   */
  getProviderByName(name: string): EmbedProvider | undefined {
    return this.providers.get(name);
  }

  /**
   * Finds the first provider that can parse the given URL.
   *
   * @param url - The URL to analyze.
   * @returns The matching {@link EmbedProvider}, or `undefined` if no provider recognizes it.
   */
  findProviderByUrl(url: string): EmbedProvider | undefined {
    for (const provider of this.providers.values()) {
      if (provider.canParseUrl(url)) {
        return provider;
      }
    }
    return undefined;
  }
}

/**
 * Built-in providers registered in {@link defaultRegistry}.
 */
export const defaultProviders: EmbedProvider[] = [
  DailyMotionProvider,
  EdPuzzleProvider,
  LoomProvider,
  SpotifyProvider,
  VimeoProvider,
  WistiaProvider,
  YouTubeProvider,
];

/**
 * Create a default registry and register all built-in providers.
 */
export const defaultRegistry = new EmbedProviderRegistry();
for (const provider of defaultProviders) {
  defaultRegistry.register(provider);
}
