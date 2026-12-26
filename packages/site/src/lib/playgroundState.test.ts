import { afterEach, describe, expect, it, vi } from "vitest";
import { getPresetById } from "../components/playground/presets";
import { DEFAULT_CDN_SOURCE } from "./cdnSources";
import {
  DEFAULT_STATE,
  decodePlaygroundState,
  encodePlaygroundState,
  getStateFromUrl,
  type PlaygroundState,
  updateUrlWithState,
} from "./playgroundState";

// Test fixtures
const DEFAULT_PRESET_ID = "youtube";
const NON_DEFAULT_PRESET_ID = "vimeo";

const PRESET_CODE = `<!DOCTYPE html>
<html>
<head>
  <script type="module" src="{{WC_URL}}"></script>
</head>
<body>
  <o-embed url="https://www.youtube.com/watch?v=dQw4w9WgXcQ"></o-embed>
</body>
</html>`;

const CUSTOM_CODE = `<!DOCTYPE html>
<html>
<body>
  <o-embed url="https://vimeo.com/123456"></o-embed>
</body>
</html>`;

describe("encodePlaygroundState", () => {
  describe("preset + seed optimization", () => {
    it("stores only seed for default preset with seed (not code)", () => {
      const state: PlaygroundState = {
        cdnSource: DEFAULT_CDN_SOURCE,
        code: "modified code after reroll",
        presetId: DEFAULT_PRESET_ID,
        seed: "se-1234",
        templateCode: PRESET_CODE,
      };

      const encoded = encodePlaygroundState(state);
      const decoded = JSON.parse(atob(encoded));

      // Should only have seed, not preset ID (default) or code
      expect(decoded).toEqual({ s: "se-1234" });
      expect(decoded.c).toBeUndefined();
      expect(decoded.p).toBeUndefined();
    });

    it("stores preset ID + seed for non-default preset with seed", () => {
      const state: PlaygroundState = {
        cdnSource: DEFAULT_CDN_SOURCE,
        code: "modified code after reroll",
        presetId: NON_DEFAULT_PRESET_ID,
        seed: "se-5678",
        templateCode: PRESET_CODE,
      };

      const encoded = encodePlaygroundState(state);
      const decoded = JSON.parse(atob(encoded));

      // Should have preset ID + seed, but not code
      expect(decoded).toEqual({ p: NON_DEFAULT_PRESET_ID, s: "se-5678" });
      expect(decoded.c).toBeUndefined();
    });
  });

  describe("custom code + seed", () => {
    it("stores template code + seed (not display code)", () => {
      const templateCode = CUSTOM_CODE;
      const displayCode = "display code with replaced URLs";

      const state: PlaygroundState = {
        cdnSource: DEFAULT_CDN_SOURCE,
        code: displayCode,
        seed: "se-9999",
        templateCode: templateCode,
      };

      const encoded = encodePlaygroundState(state);
      const decoded = JSON.parse(atob(encoded));

      // Should store template (not display) + seed
      expect(decoded.c).toBe(btoa(templateCode));
      expect(decoded.s).toBe("se-9999");
      // Decode the stored code to verify it's the template
      expect(atob(decoded.c)).toBe(templateCode);
    });
  });

  describe("no seed cases", () => {
    it("encodes preset without seed when code differs from preset", () => {
      // When preset is selected but code has been modified, store both
      const state: PlaygroundState = {
        cdnSource: DEFAULT_CDN_SOURCE,
        code: "modified code",
        presetId: NON_DEFAULT_PRESET_ID,
      };

      const encoded = encodePlaygroundState(state);
      const decoded = JSON.parse(atob(encoded));

      // Should store preset ID and code (since code differs from preset)
      expect(decoded.p).toBe(NON_DEFAULT_PRESET_ID);
      expect(decoded.c).toBeDefined();
    });

    it("stores custom code when no preset", () => {
      const state: PlaygroundState = {
        cdnSource: DEFAULT_CDN_SOURCE,
        code: CUSTOM_CODE,
      };

      const encoded = encodePlaygroundState(state);
      const decoded = JSON.parse(atob(encoded));

      expect(decoded.c).toBe(btoa(CUSTOM_CODE));
      expect(decoded.s).toBeUndefined();
    });
  });

  describe("CDN source", () => {
    it("stores CDN source when not default", () => {
      const state: PlaygroundState = {
        cdnSource: { type: "jsdelivr" },
        code: CUSTOM_CODE,
      };

      const encoded = encodePlaygroundState(state);
      const decoded = JSON.parse(atob(encoded));

      expect(decoded.cdn).toBe("jsdelivr");
    });

    it("omits CDN source when default", () => {
      const state: PlaygroundState = {
        cdnSource: DEFAULT_CDN_SOURCE,
        code: CUSTOM_CODE,
      };

      const encoded = encodePlaygroundState(state);
      const decoded = JSON.parse(atob(encoded));

      expect(decoded.cdn).toBeUndefined();
    });
  });
});

describe("decodePlaygroundState", () => {
  it("decodes seed-only state correctly", () => {
    const encoded = btoa(JSON.stringify({ s: "se-1234" }));
    const decoded = decodePlaygroundState(encoded);

    expect(decoded.seed).toBe("se-1234");
    expect(decoded.presetId).toBeUndefined();
    expect(decoded.code).toBe(DEFAULT_STATE.code);
  });

  it("decodes preset + seed state correctly", () => {
    const encoded = btoa(JSON.stringify({ p: "vimeo", s: "se-5678" }));
    const decoded = decodePlaygroundState(encoded);

    expect(decoded.presetId).toBe("vimeo");
    expect(decoded.seed).toBe("se-5678");
  });

  it("decodes custom code + seed state correctly", () => {
    const encoded = btoa(
      JSON.stringify({
        c: btoa(CUSTOM_CODE),
        s: "se-9999",
      }),
    );
    const decoded = decodePlaygroundState(encoded);

    expect(decoded.code).toBe(CUSTOM_CODE);
    expect(decoded.seed).toBe("se-9999");
  });

  it("returns default state for empty input", () => {
    const decoded = decodePlaygroundState("");
    expect(decoded).toEqual(DEFAULT_STATE);
  });

  it("returns default state for invalid input", () => {
    const decoded = decodePlaygroundState("not-valid-base64!!!");
    expect(decoded).toEqual(DEFAULT_STATE);
  });

  it("returns default state for invalid JSON", () => {
    const encoded = btoa("not valid json");
    const decoded = decodePlaygroundState(encoded);
    expect(decoded).toEqual(DEFAULT_STATE);
  });
});

describe("round-trip encoding/decoding", () => {
  it("preserves preset + seed through round-trip", () => {
    const original: PlaygroundState = {
      cdnSource: DEFAULT_CDN_SOURCE,
      code: "display code (ignored)",
      presetId: NON_DEFAULT_PRESET_ID,
      seed: "se-roundtrip",
      templateCode: PRESET_CODE,
    };

    const encoded = encodePlaygroundState(original);
    const decoded = decodePlaygroundState(encoded);

    expect(decoded.presetId).toBe(original.presetId);
    expect(decoded.seed).toBe(original.seed);
    // Note: code is NOT preserved - it's regenerated from preset + seed
  });

  it("preserves custom template + seed through round-trip", () => {
    const original: PlaygroundState = {
      cdnSource: DEFAULT_CDN_SOURCE,
      code: "display code (ignored)",
      seed: "se-custom",
      templateCode: CUSTOM_CODE,
    };

    const encoded = encodePlaygroundState(original);
    const decoded = decodePlaygroundState(encoded);

    // Template is stored, so code should match template
    expect(decoded.code).toBe(CUSTOM_CODE);
    expect(decoded.seed).toBe(original.seed);
  });

  it("preserves CDN source through round-trip", () => {
    const original: PlaygroundState = {
      cdnSource: { type: "unpkg" },
      code: CUSTOM_CODE,
    };

    const encoded = encodePlaygroundState(original);
    const decoded = decodePlaygroundState(encoded);

    expect(decoded.cdnSource.type).toBe("unpkg");
  });

  it("round-trips Unicode and emoji code without throwing", () => {
    const unicodeCode =
      '<h2>🎬 Café — 日本語</h2><o-embed url="https://youtu.be/dQw4w9WgXcQ"></o-embed>';
    const original: PlaygroundState = {
      cdnSource: DEFAULT_CDN_SOURCE,
      code: unicodeCode,
    };

    const encoded = encodePlaygroundState(original);
    expect(encoded.length).toBeGreaterThan(0);

    const decoded = decodePlaygroundState(encoded);
    expect(decoded.code).toBe(unicodeCode);
  });
});

describe("URL size optimization", () => {
  it("preset + seed URL is significantly smaller than storing full code", () => {
    const state: PlaygroundState = {
      cdnSource: DEFAULT_CDN_SOURCE,
      code: PRESET_CODE + " with additional content ".repeat(10),
      presetId: NON_DEFAULT_PRESET_ID,
      seed: "se-1234",
      templateCode: PRESET_CODE,
    };

    const optimizedEncoded = encodePlaygroundState(state);

    // Compare to what it would be if we stored the full code
    const unoptimizedState = {
      c: btoa(state.code),
      p: state.presetId,
      s: state.seed,
    };
    const unoptimizedEncoded = btoa(JSON.stringify(unoptimizedState));

    // Optimized should be much smaller
    expect(optimizedEncoded.length).toBeLessThan(unoptimizedEncoded.length / 2);
  });

  it("seed-only URL is very compact", () => {
    const state: PlaygroundState = {
      cdnSource: DEFAULT_CDN_SOURCE,
      code: "long display code ".repeat(50),
      presetId: DEFAULT_PRESET_ID, // Default preset
      seed: "se-1234",
      templateCode: PRESET_CODE,
    };

    const encoded = encodePlaygroundState(state);

    // Should be very short - just {"s":"se-1234"} base64 encoded
    // That's about 24 characters
    expect(encoded.length).toBeLessThan(30);
  });
});

describe("URL preset deep links", () => {
  afterEach(() => {
    window.history.replaceState({}, "", "/");
    vi.restoreAllMocks();
  });

  it("loads a valid ?preset= when ?state= is absent", () => {
    window.history.replaceState(
      {},
      "",
      "/wc/playground/?preset=custom-provider",
    );
    const preset = getPresetById("custom-provider");
    const state = getStateFromUrl();

    expect(preset).toBeDefined();
    expect(state.presetId).toBe("custom-provider");
    expect(state.code).toBe(preset?.code);
  });

  it("falls back to DEFAULT_STATE for an unknown ?preset=", () => {
    window.history.replaceState({}, "", "/wc/playground/?preset=bogus");
    expect(getStateFromUrl()).toEqual(DEFAULT_STATE);
  });

  it("prefers ?state= over ?preset= when both are present", () => {
    const encoded = encodePlaygroundState({
      cdnSource: DEFAULT_CDN_SOURCE,
      code: CUSTOM_CODE,
    });
    window.history.replaceState(
      {},
      "",
      `/wc/playground/?preset=vimeo&state=${encodeURIComponent(encoded)}`,
    );

    const state = getStateFromUrl();
    expect(state.presetId).toBeUndefined();
    expect(state.code).toBe(CUSTOM_CODE);
  });

  it("removes stale or bogus ?preset= parameters in updateUrlWithState()", () => {
    window.history.replaceState({}, "", "/wc/playground/?preset=bogus");
    updateUrlWithState({
      cdnSource: DEFAULT_CDN_SOURCE,
      code: getPresetById("custom-provider")?.code ?? CUSTOM_CODE,
      presetId: "custom-provider",
    });

    const params = new URLSearchParams(window.location.search);
    expect(params.get("preset")).toBeNull();
    expect(params.get("state")).toBeTruthy();
  });

  it("resolves default ?preset=youtube and clears query params in updateUrlWithState()", () => {
    const preset = getPresetById("youtube");
    expect(preset).toBeDefined();
    window.history.replaceState({}, "", "/wc/playground/?preset=youtube");

    const state = getStateFromUrl();
    expect(state.presetId).toBe("youtube");
    expect(state.code).toBe(preset?.code);

    updateUrlWithState(state);
    expect(window.location.search).toBe("");
  });

  it("ensures every ?preset= link in docs references a defined preset", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const docsDir = path.resolve(import.meta.dirname, "../content/docs");
    const refs: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(md|mdx)$/.test(entry.name)) {
          const text = fs.readFileSync(full, "utf8");
          for (const m of text.matchAll(
            /\/wc\/playground\/\?[^"'\s)>#]*\bpreset=([^&"'\s)>#]+)/g,
          )) {
            refs.push(`${path.relative(docsDir, full)} -> ${m[1]}`);
          }
        }
      }
    };
    walk(docsDir);
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      const id = ref.split(" -> ")[1];
      expect(getPresetById(id), `unknown preset in docs: ${ref}`).toBeDefined();
    }
  });
});
