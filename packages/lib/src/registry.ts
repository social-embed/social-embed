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

  /**
   * Creates an instance of {@link EmbedProviderRegistry}.
   */
  constructor() {
    this.providers = new Map();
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
  }

  /**
   * Removes a registered provider by name.
   *
   * @param name - A provider’s `name` property.
   * @returns `true` if a provider was removed, or `false` if none matched.
   */
  unregister(name: string): boolean {
    return this.providers.delete(name);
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
