import { describe, expect, it } from "vitest";
import type { EmbedProvider } from "./provider";
import { YouTubeProvider } from "./providers/youtube";
import { EmbedProviderRegistry } from "./registry";

describe("EmbedProviderRegistry", () => {
  it("should register and retrieve a provider by name", () => {
    const registry = new EmbedProviderRegistry();
    registry.register(YouTubeProvider);

    // 1. Should retrieve the same provider instance by name
    const foundProvider = registry.getProviderByName("YouTube");
    expect(foundProvider).toBeDefined();
    expect(foundProvider?.name).toBe("YouTube");
  });

  it("should find the correct provider for a YouTube URL", () => {
    const registry = new EmbedProviderRegistry();
    registry.register(YouTubeProvider);

    const testUrl = "https://www.youtube.com/watch?v=FTQbiNvZqaY";
    const provider = registry.findProviderByUrl(testUrl);

    expect(provider).toBeDefined();
    expect(provider?.name).toBe("YouTube");

    // Check that getIdFromUrl works
    const id = provider?.getIdFromUrl(testUrl);
    expect(id).toBe("FTQbiNvZqaY");

    // Check embed URL construction
    const embedUrl = provider?.getEmbedUrlFromId("FTQbiNvZqaY");
    expect(embedUrl).toBe("https://www.youtube.com/embed/FTQbiNvZqaY");
  });

  it("should return undefined for an unknown URL", () => {
    const registry = new EmbedProviderRegistry();
    // No providers registered
    const testUrl = "https://example.com/unknown/video/12345";
    const provider = registry.findProviderByUrl(testUrl);

    expect(provider).toBeUndefined();
  });

  it("should support a custom provider", () => {
    // 1. Create a custom provider inline
    const MyCustomProvider: EmbedProvider = {
      canParseUrl(url: string) {
        // e.g. matches "https://mycustom.example.com/video/<id>"
        return /mycustom\.example\.com\/video\//.test(url);
      },
      getEmbedUrlFromId(id: string) {
        return `https://mycustom.example.com/embed/${id}`;
      },
      getIdFromUrl(url: string) {
        // e.g. last URL segment is the ID
        return url.split("/").pop() || "";
      },
      name: "MyCustom",
    };

    // 2. Create a new registry and register both YouTube + MyCustom
    const registry = new EmbedProviderRegistry();
    registry.register(YouTubeProvider);
    registry.register(MyCustomProvider);

    // 3. Confirm that MyCustomProvider is found by name
    const foundByName = registry.getProviderByName("MyCustom");
    expect(foundByName).toBeDefined();
    expect(foundByName?.name).toBe("MyCustom");

    // 4. Confirm the registry can parse a MyCustom URL
    const customUrl = "https://mycustom.example.com/video/xyz123";
    const foundByUrl = registry.findProviderByUrl(customUrl);
    expect(foundByUrl).toBeDefined();
    expect(foundByUrl?.name).toBe("MyCustom");

    // 5. Confirm ID and embed URL logic
    const extractedId = foundByUrl?.getIdFromUrl(customUrl);
    expect(extractedId).toBe("xyz123");

    const embedUrl = foundByUrl?.getEmbedUrlFromId("xyz123");
    expect(embedUrl).toBe("https://mycustom.example.com/embed/xyz123");
  });

  it("should unregister a registered provider by name", () => {
    const registry = new EmbedProviderRegistry();
    registry.register(YouTubeProvider);

    expect(registry.unregister("YouTube")).toBe(true);
    expect(registry.getProviderByName("YouTube")).toBeUndefined();
    expect(
      registry.findProviderByUrl("https://www.youtube.com/watch?v=FTQbiNvZqaY"),
    ).toBeUndefined();
    expect(registry.unregister("YouTube")).toBe(false);
    expect(registry.unregister("Missing")).toBe(false);
  });

  it("should notify subscribers on register and successful unregister only", () => {
    const registry = new EmbedProviderRegistry();
    let calls = 0;
    const unsubscribe = registry.subscribe(() => {
      calls++;
    });

    registry.register(YouTubeProvider);
    expect(calls).toBe(1);

    expect(registry.unregister("Missing")).toBe(false);
    expect(calls).toBe(1);

    expect(registry.unregister("YouTube")).toBe(true);
    expect(calls).toBe(2);

    unsubscribe();
    registry.register(YouTubeProvider);
    expect(calls).toBe(2);
  });

  it("should notify remaining subscribers when a listener throws", () => {
    const registry = new EmbedProviderRegistry();
    const boom = new Error("listener failed");
    let secondCalls = 0;

    registry.subscribe(() => {
      throw boom;
    });
    registry.subscribe(() => {
      secondCalls++;
    });

    expect(() => registry.register(YouTubeProvider)).toThrow(boom);
    expect(secondCalls).toBe(1);
  });

  it("should throw AggregateError when multiple subscribers throw and still notify the rest", () => {
    const registry = new EmbedProviderRegistry();
    const err1 = new Error("first failure");
    const err2 = new Error("second failure");
    let thirdCalls = 0;

    registry.subscribe(() => {
      throw err1;
    });
    registry.subscribe(() => {
      throw err2;
    });
    registry.subscribe(() => {
      thirdCalls++;
    });

    let caught: unknown;
    try {
      registry.register(YouTubeProvider);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AggregateError);
    expect((caught as AggregateError).errors).toEqual([err1, err2]);
    expect(thirdCalls).toBe(1);
  });

  it("should handle re-entrant unsubscribe and register during notify", () => {
    const registry = new EmbedProviderRegistry();
    let secondCalls = 0;
    const unsubFirst = registry.subscribe(() => {
      unsubFirst();
      if (!registry.getProviderByName("ReEntrant")) {
        registry.register({
          canParseUrl: () => false,
          getEmbedUrlFromId: (id) => `https://reentrant.example/${id}`,
          getIdFromUrl: () => "",
          name: "ReEntrant",
        });
      }
    });
    registry.subscribe(() => {
      secondCalls++;
    });

    registry.register(YouTubeProvider);
    expect(secondCalls).toBe(2);
    expect(registry.getProviderByName("ReEntrant")).toBeDefined();
  });

  it("should not fire a listener unsubscribed by an earlier listener during notify", () => {
    const registry = new EmbedProviderRegistry();
    let secondCalls = 0;
    const unsubSecond = registry.subscribe(() => {
      secondCalls++;
    });
    const unsubFirst = registry.subscribe(() => {
      unsubSecond();
    });
    // Ensure first runs before second by re-registering order.
    unsubFirst();
    unsubSecond();

    const calls: string[] = [];
    let removeB: () => void = () => {};
    registry.subscribe(() => {
      calls.push("A");
      removeB();
    });
    removeB = registry.subscribe(() => {
      calls.push("B");
    });

    registry.register(YouTubeProvider);
    expect(calls).toEqual(["A"]);
    expect(secondCalls).toBe(0);
  });

  it("should increment version only on mutations", () => {
    const registry = new EmbedProviderRegistry();
    const initial = registry.version;
    registry.register(YouTubeProvider);
    expect(registry.version).toBe(initial + 1);
    expect(registry.unregister("DoesNotExist")).toBe(false);
    expect(registry.version).toBe(initial + 1);
    expect(registry.unregister("YouTube")).toBe(true);
    expect(registry.version).toBe(initial + 2);
  });
});
