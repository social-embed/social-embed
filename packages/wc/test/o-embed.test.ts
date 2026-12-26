import { defaultRegistry } from "@social-embed/lib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectShadowDomEventually, fixture, html } from "./utils";
import "../src/OEmbedElement";
import type { OEmbedElement } from "../src/OEmbedElement";

describe("o-embed", () => {
  it("is defined as a custom element", () => {
    expect(customElements.get("o-embed")).toBeDefined();
  });

  it("renders empty with no URL", async () => {
    const el = await fixture<HTMLElement>(html`<o-embed></o-embed>`);

    // The component should render an empty shadow DOM when no URL is provided
    expect(el.shadowRoot).toBeTruthy();

    // Check that the shadow DOM is effectively empty (no slot or iframe)
    const slot = el.shadowRoot?.querySelector("slot");
    expect(slot).toBeNull();

    const iframe = el.shadowRoot?.querySelector("iframe");
    expect(iframe).toBeNull();

    // Verify that the shadow DOM is empty or contains only comments
    const children = Array.from(el.shadowRoot?.children || []);
    expect(children.length).toBe(0);
  });

  it("fallback to <iframe> for unrecognized but valid URL", async () => {
    const customUrl = "https://example.com/myembed/video1234";
    const el = await fixture(html`<o-embed url=${customUrl}></o-embed>`);

    const iframe = el.shadowRoot?.querySelector("iframe");
    expect(iframe).toBeTruthy();
    expect(iframe?.getAttribute("src")).toBe(customUrl);
    expect(iframe?.getAttribute("width")).toBe("560");
    expect(iframe?.getAttribute("height")).toBe("315");
    expect(iframe?.getAttribute("frameborder")).toBe("0");

    const slot = el.shadowRoot?.querySelector("slot");
    expect(slot).toBeTruthy();
  });

  it("renders an error message for invalid URLs", async () => {
    const invalidUrl = "not a valid url";
    const el = document.createElement("o-embed") as OEmbedElement;
    el.url = invalidUrl;
    document.body.appendChild(el);

    // Wait for component to render
    await expectShadowDomEventually(el, (shadow) => {
      return shadow.textContent?.includes("No provider found for") || false;
    });

    // Check error message content
    const errorText = el.shadowRoot?.textContent?.trim();
    expect(errorText).toContain("No provider found for");

    // The invalidUrl should appear in the error message
    // We need to check if it's part of the error message, removing any styling content
    const textWithoutStyles = errorText
      ?.replace(/:\s*host\s*\{[^}]*\}|iframe\s*\{[^}]*\}/g, "")
      .trim();
    expect(textWithoutStyles).toContain(invalidUrl);

    // Verify no iframe is rendered
    const iframe = el.shadowRoot?.querySelector("iframe");
    expect(iframe).toBeNull();

    document.body.removeChild(el);
  });

  it("respects custom width and height attributes", async () => {
    const customUrl = "https://example.com/video";
    const customWidth = "800";
    const customHeight = "450";

    const el = await fixture(
      html`<o-embed
        url=${customUrl}
        width=${customWidth}
        height=${customHeight}
      ></o-embed>`,
    );

    const iframe = el.shadowRoot?.querySelector("iframe");
    expect(iframe).toBeTruthy();
    expect(iframe?.getAttribute("width")).toBe(customWidth);
    expect(iframe?.getAttribute("height")).toBe(customHeight);
  });

  it("renders YouTube embed for YouTube URL", async () => {
    const youtubeUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
    const el = document.createElement("o-embed") as OEmbedElement;
    el.url = youtubeUrl;
    document.body.appendChild(el);

    // Wait for component to render
    await expectShadowDomEventually(el, (shadow) => {
      return shadow.querySelector("iframe") !== null;
    });

    // Basic iframe checks
    const iframe = el.shadowRoot?.querySelector("iframe");
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute("src")).toContain(
      "youtube.com/embed/dQw4w9WgXcQ",
    );
    expect(iframe?.getAttribute("width")).toBe("560");
    expect(iframe?.getAttribute("height")).toBe("315");
    expect(iframe?.getAttribute("frameborder")).toBe("0");

    // Check for YouTube-specific attributes
    // The component might not set the allow attribute for YouTube embeds
    // Let's check if allowfullscreen is set instead
    expect(iframe?.hasAttribute("allowfullscreen")).toBe(true);

    document.body.removeChild(el);
  });

  it("renders Vimeo embed for Vimeo URL", async () => {
    const vimeoUrl = "https://vimeo.com/148751763";
    const el = await fixture(html`<o-embed url=${vimeoUrl}></o-embed>`);

    const iframe = el.shadowRoot?.querySelector("iframe");
    expect(iframe).toBeTruthy();

    // Check that the src contains vimeo embed URL format
    const src = iframe?.getAttribute("src");
    expect(src).toContain("player.vimeo.com/video/");
    expect(src).toContain("148751763");

    // Check for Vimeo-specific attributes
    expect(iframe?.getAttribute("allow")).toBe(
      "autoplay; fullscreen; picture-in-picture; encrypted-media",
    );

    expect(iframe?.hasAttribute("allowfullscreen")).toBe(true);
  });

  it("keeps the privacy hash of an unlisted Vimeo video", async () => {
    const url = "https://vimeo.com/123456789/0a1b2c3d4e";
    const el = await fixture(html`<o-embed url=${url}></o-embed>`);
    const src = el.shadowRoot?.querySelector("iframe")?.getAttribute("src");
    expect(src).toBe("https://player.vimeo.com/video/123456789?h=0a1b2c3d4e");
  });

  it("respects allowfullscreen attribute", async () => {
    const youtubeUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

    // Test with allowfullscreen set to false
    const el = document.createElement("o-embed") as OEmbedElement;
    el.url = youtubeUrl;
    el.allowfullscreen = false;
    document.body.appendChild(el);

    // Wait for component to render
    await expectShadowDomEventually(el, (shadow) => {
      return shadow.querySelector("iframe") !== null;
    });

    // Verify the allowfullscreen attribute is not set
    const iframe = el.shadowRoot?.querySelector("iframe");
    expect(iframe).not.toBeNull();
    expect(iframe?.hasAttribute("allowfullscreen")).toBe(false);

    // Now toggle to true
    el.allowfullscreen = true;

    // Wait for component to update
    await expectShadowDomEventually(el, (shadow) => {
      const iframe = shadow.querySelector("iframe");
      return iframe?.hasAttribute("allowfullscreen") === true;
    });

    // Verify the allowfullscreen attribute is now set
    const updatedIframe = el.shadowRoot?.querySelector("iframe");
    expect(updatedIframe?.hasAttribute("allowfullscreen")).toBe(true);

    document.body.removeChild(el);
  });

  // New tests for Spotify
  describe("Spotify embedding", () => {
    it("renders Spotify track embed", async () => {
      const spotifyTrackUrl =
        "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT";
      const el = await fixture(
        html`<o-embed url=${spotifyTrackUrl}></o-embed>`,
      );

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the src contains spotify embed URL format
      const src = iframe?.getAttribute("src");
      expect(src).toContain("open.spotify.com/embed/track/");
      expect(src).toContain("4cOdK2wGLETKBW3PvgPWqT");

      // Check iframe attributes
      expect(iframe?.getAttribute("frameborder")).toBe("0");
      expect(iframe?.getAttribute("allowtransparency")).toBe("true");
      expect(iframe?.getAttribute("width")).toBe("100%");
      expect(iframe?.getAttribute("height")).toBe("352");

      // Check rendered bounding box in Chromium matches default Spotify dimensions
      const hostRect = el.getBoundingClientRect();
      const iframeRect = (iframe as HTMLIFrameElement).getBoundingClientRect();
      expect(Math.round(iframeRect.height)).toBe(352);
      expect(Math.abs(iframeRect.width - hostRect.width)).toBeLessThanOrEqual(
        1,
      );
    });

    it("respects explicit width and height on Spotify embed", async () => {
      const spotifyTrackUrl =
        "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT";
      const el = await fixture(
        html`<o-embed
          url=${spotifyTrackUrl}
          width="300"
          height="80"
        ></o-embed>`,
      );

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();
      expect(iframe?.getAttribute("width")).toBe("300");
      expect(iframe?.getAttribute("height")).toBe("80");

      const iframeRect = (iframe as HTMLIFrameElement).getBoundingClientRect();
      expect(Math.round(iframeRect.width)).toBe(300);
      expect(Math.round(iframeRect.height)).toBe(80);
    });

    it("renders Spotify album embed", async () => {
      const spotifyAlbumUrl =
        "https://open.spotify.com/album/1DFixLWuPkv3KT3TnV35m3";
      const el = await fixture(
        html`<o-embed url=${spotifyAlbumUrl}></o-embed>`,
      );

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the src contains spotify embed URL format
      const src = iframe?.getAttribute("src");
      expect(src).toContain("open.spotify.com/embed/album/");
      expect(src).toContain("1DFixLWuPkv3KT3TnV35m3");
    });

    it("renders Spotify playlist embed", async () => {
      const spotifyPlaylistUrl =
        "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M";
      const el = await fixture(
        html`<o-embed url=${spotifyPlaylistUrl}></o-embed>`,
      );

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the src contains spotify embed URL format
      const src = iframe?.getAttribute("src");
      expect(src).toContain("open.spotify.com/embed/playlist/");
      expect(src).toContain("37i9dQZF1DXcBWIGoYBM5M");
    });
  });

  // Tests for DailyMotion
  describe("DailyMotion embedding", () => {
    it("renders DailyMotion embed for DailyMotion URL", async () => {
      const dailyMotionUrl = "https://www.dailymotion.com/video/x8a2ke3";
      const el = await fixture(html`<o-embed url=${dailyMotionUrl}></o-embed>`);

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the src contains dailymotion embed URL format
      const src = iframe?.getAttribute("src");
      expect(src).toContain("dailymotion.com/embed/video/");
      expect(src).toContain("x8a2ke3");

      // Check iframe attributes
      expect(iframe?.getAttribute("frameborder")).toBe("0");
      expect(iframe?.getAttribute("allow")).toBe(
        "autoplay; fullscreen; picture-in-picture",
      );
      expect(iframe?.hasAttribute("allowfullscreen")).toBe(true);
    });
  });

  // Tests for EdPuzzle
  describe("EdPuzzle embedding", () => {
    it("renders EdPuzzle embed for EdPuzzle URL", async () => {
      const edPuzzleUrl = "https://edpuzzle.com/media/60eebed0d6188041831a94d0";
      const el = await fixture(html`<o-embed url=${edPuzzleUrl}></o-embed>`);

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the src contains edpuzzle embed URL format
      const src = iframe?.getAttribute("src");
      expect(src).toContain("edpuzzle.com/embed/media/");
      expect(src).toContain("60eebed0d6188041831a94d0");

      // Check iframe attributes
      expect(iframe?.getAttribute("frameborder")).toBe("0");
    });
  });

  // Tests for Wistia
  describe("Wistia embedding", () => {
    it("renders Wistia embed for Wistia URL", async () => {
      const wistiaUrl = "https://support.wistia.com/medias/e4a27b971d";
      const el = await fixture(html`<o-embed url=${wistiaUrl}></o-embed>`);

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the src contains wistia embed URL format
      const src = iframe?.getAttribute("src");
      expect(src).toContain("fast.wistia.net/embed/iframe/");
      expect(src).toContain("e4a27b971d");

      // Check iframe attributes
      expect(iframe?.getAttribute("frameborder")).toBe("0");
      expect(iframe?.hasAttribute("allowfullscreen")).toBe(true);
    });

    it("renders Wistia embed for a fast.wistia.com URL", async () => {
      const wistiaUrl = "https://fast.wistia.com/medias/e4a27b971d";
      const el = await fixture(html`<o-embed url=${wistiaUrl}></o-embed>`);

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("src")).toBe(
        "https://fast.wistia.net/embed/iframe/e4a27b971d",
      );
    });

    it("renders Wistia embed for an account subdomain URL", async () => {
      const wistiaUrl = "https://acme.wistia.com/medias/e4a27b971d";
      const el = await fixture(html`<o-embed url=${wistiaUrl}></o-embed>`);

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("src")).toBe(
        "https://fast.wistia.net/embed/iframe/e4a27b971d",
      );
    });

    it("renders Wistia embed for a fast.wistia.net embed URL", async () => {
      const wistiaUrl = "https://fast.wistia.net/embed/iframe/e4a27b971d";
      const el = await fixture(html`<o-embed url=${wistiaUrl}></o-embed>`);

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("src")).toBe(
        "https://fast.wistia.net/embed/iframe/e4a27b971d",
      );
    });
  });

  // Tests for Loom
  describe("Loom embedding", () => {
    it("renders Loom embed for Loom URL", async () => {
      const loomUrl =
        "https://www.loom.com/share/3f0b152c0c324dc7bc0f965b0fd2f6d0";
      const el = await fixture(html`<o-embed url=${loomUrl}></o-embed>`);

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the src contains loom embed URL format
      const src = iframe?.getAttribute("src");
      expect(src).toContain("loom.com/embed/");
      expect(src).toContain("3f0b152c0c324dc7bc0f965b0fd2f6d0");

      // Check iframe attributes
      expect(iframe?.getAttribute("frameborder")).toBe("0");
      expect(iframe?.hasAttribute("allowfullscreen")).toBe(true);
    });
  });

  // Tests for dynamic behavior
  describe("Dynamic behavior", () => {
    it("updates embed when URL changes from one provider to another", async () => {
      // Start with YouTube
      const youtubeUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
      const el = document.createElement("o-embed") as OEmbedElement;
      el.url = youtubeUrl;
      document.body.appendChild(el);

      // Wait for YouTube embed to render
      await expectShadowDomEventually(el, (shadow) => {
        const iframe = shadow.querySelector("iframe");
        return (
          iframe?.getAttribute("src")?.includes("youtube.com/embed/") || false
        );
      });

      let iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("src")).toContain(
        "youtube.com/embed/dQw4w9WgXcQ",
      );

      // Now change to Vimeo
      const vimeoUrl = "https://vimeo.com/148751763";
      el.url = vimeoUrl;

      // Wait for Vimeo embed to render
      await expectShadowDomEventually(el, (shadow) => {
        const iframe = shadow.querySelector("iframe");
        return (
          iframe?.getAttribute("src")?.includes("player.vimeo.com/video/") ||
          false
        );
      });

      // Verify iframe src has changed to Vimeo
      iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("src")).toContain(
        "player.vimeo.com/video/148751763",
      );

      document.body.removeChild(el);
    });

    it("updates embed when width and height change", async () => {
      const youtubeUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
      const el = document.createElement("o-embed") as OEmbedElement;
      el.url = youtubeUrl;
      el.width = "560";
      el.height = "315";
      document.body.appendChild(el);

      // Wait for YouTube embed to render
      await expectShadowDomEventually(el, (shadow) => {
        const iframe = shadow.querySelector("iframe");
        return iframe !== null;
      });

      // Check initial dimensions
      let iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("width")).toBe("560");
      expect(iframe?.getAttribute("height")).toBe("315");

      // Change dimensions
      el.width = "640";
      el.height = "480";

      // Wait for iframe to update
      await expectShadowDomEventually(el, (shadow) => {
        const iframe = shadow.querySelector("iframe");
        return (
          iframe?.getAttribute("width") === "640" &&
          iframe?.getAttribute("height") === "480"
        );
      });

      // Verify dimensions have changed
      iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("width")).toBe("640");
      expect(iframe?.getAttribute("height")).toBe("480");

      document.body.removeChild(el);
    });
  });

  // Tests for CSS custom properties
  describe("CSS and styling", () => {
    it("applies CSS custom properties for iframe dimensions", async () => {
      // Create wrapper with custom CSS properties
      const wrapper = document.createElement("div");
      wrapper.style.setProperty("--social-embed-iframe-width", "400px");
      wrapper.style.setProperty("--social-embed-iframe-height", "300px");
      document.body.appendChild(wrapper);

      // Create the o-embed element inside the wrapper
      const youtubeUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
      const el = document.createElement("o-embed") as OEmbedElement;
      el.url = youtubeUrl;
      wrapper.appendChild(el);

      // Wait for component to render
      await expectShadowDomEventually(el, (shadow) => {
        return shadow.querySelector("iframe") !== null;
      });

      // Get computed style of the iframe
      const iframe = el.shadowRoot?.querySelector("iframe");
      if (iframe) {
        const computedStyle = window.getComputedStyle(iframe);
        expect(computedStyle.width).toBe("400px");
        expect(computedStyle.height).toBe("300px");
      }

      // Clean up
      document.body.removeChild(wrapper);
    });

    it("handles percentage-based dimensions", async () => {
      const youtubeUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
      const el = document.createElement("o-embed") as OEmbedElement;
      el.url = youtubeUrl;
      el.width = "100%";
      el.height = "100%";
      document.body.appendChild(el);

      // Wait for component to render
      await expectShadowDomEventually(el, (shadow) => {
        return shadow.querySelector("iframe") !== null;
      });

      // Check that percentage values are applied correctly
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("width")).toBe("100%");
      expect(iframe?.getAttribute("height")).toBe("100%");

      document.body.removeChild(el);
    });
  });

  // Edge case tests
  describe("Edge cases", () => {
    it("handles YouTube URL with query parameters", async () => {
      const youtubeUrlWithParams =
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=60s&feature=youtu.be";
      const el = await fixture(
        html`<o-embed url=${youtubeUrlWithParams}></o-embed>`,
      );

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the correct video ID was extracted despite the query parameters
      const src = iframe?.getAttribute("src");
      expect(src).toContain("youtube.com/embed/dQw4w9WgXcQ");
    });

    it("handles YouTube URL with fragment", async () => {
      const youtubeUrlWithFragment =
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ#t=60s";
      const el = await fixture(
        html`<o-embed url=${youtubeUrlWithFragment}></o-embed>`,
      );

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the correct video ID was extracted despite the fragment
      const src = iframe?.getAttribute("src");
      expect(src).toContain("youtube.com/embed/dQw4w9WgXcQ");
    });

    it("handles YouTube shortened URL format", async () => {
      const youtubeShortUrl = "https://youtu.be/dQw4w9WgXcQ";
      const el = await fixture(
        html`<o-embed url=${youtubeShortUrl}></o-embed>`,
      );

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the correct video ID was extracted from the short URL
      const src = iframe?.getAttribute("src");
      expect(src).toContain("youtube.com/embed/dQw4w9WgXcQ");
    });

    it("handles YouTube Shorts URL and uses portrait dimensions", async () => {
      const youtubeShortsUrl = "https://www.youtube.com/shorts/eWasNsSa42s";
      const el = document.createElement("o-embed") as OEmbedElement;
      el.url = youtubeShortsUrl;
      document.body.appendChild(el);

      // Wait for component to render
      await expectShadowDomEventually(el, (shadow) => {
        return shadow.querySelector("iframe") !== null;
      });

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the correct video ID was extracted
      const src = iframe?.getAttribute("src");
      expect(src).toContain("youtube.com/embed/eWasNsSa42s");

      // Shorts should use portrait dimensions (347x616)
      expect(iframe?.getAttribute("width")).toBe("347");
      expect(iframe?.getAttribute("height")).toBe("616");

      document.body.removeChild(el);
    });

    it("uses default landscape dimensions for regular YouTube videos", async () => {
      const youtubeUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
      const el = await fixture(html`<o-embed url=${youtubeUrl}></o-embed>`);

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Regular YouTube should use landscape dimensions (560x315)
      expect(iframe?.getAttribute("width")).toBe("560");
      expect(iframe?.getAttribute("height")).toBe("315");
    });

    it("respects user-specified dimensions for Shorts URL", async () => {
      const youtubeShortsUrl = "https://www.youtube.com/shorts/eWasNsSa42s";
      const el = document.createElement("o-embed") as OEmbedElement;
      el.url = youtubeShortsUrl;
      el.setAttribute("width", "400");
      el.setAttribute("height", "700");
      document.body.appendChild(el);

      // Wait for component to render
      await expectShadowDomEventually(el, (shadow) => {
        return shadow.querySelector("iframe") !== null;
      });

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // User-specified dimensions should be used even for Shorts
      expect(iframe?.getAttribute("width")).toBe("400");
      expect(iframe?.getAttribute("height")).toBe("700");

      document.body.removeChild(el);
    });

    it("respects explicitly-set default dimensions for Shorts URL", async () => {
      // Edge case: user explicitly sets 560x315 (the default) on a Shorts URL
      // Their explicit choice should be respected, not overridden with Shorts dimensions
      const youtubeShortsUrl = "https://www.youtube.com/shorts/eWasNsSa42s";
      const el = document.createElement("o-embed") as OEmbedElement;
      el.url = youtubeShortsUrl;
      el.setAttribute("width", "560");
      el.setAttribute("height", "315");
      document.body.appendChild(el);

      // Wait for component to render
      await expectShadowDomEventually(el, (shadow) => {
        return shadow.querySelector("iframe") !== null;
      });

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // User explicitly set 560x315, so those should be used even for Shorts
      expect(iframe?.getAttribute("width")).toBe("560");
      expect(iframe?.getAttribute("height")).toBe("315");

      document.body.removeChild(el);
    });

    it("handles Shorts URL with query parameters", async () => {
      const youtubeShortsUrl =
        "https://www.youtube.com/shorts/eWasNsSa42s?feature=share";
      const el = await fixture(
        html`<o-embed url=${youtubeShortsUrl}></o-embed>`,
      );

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();

      // Check that the correct video ID was extracted despite query params
      const src = iframe?.getAttribute("src");
      expect(src).toContain("youtube.com/embed/eWasNsSa42s");

      // Should still use Shorts dimensions
      expect(iframe?.getAttribute("width")).toBe("347");
      expect(iframe?.getAttribute("height")).toBe("616");
    });

    it("uses Shorts dimensions in CSS fallback for Shorts URLs", async () => {
      const youtubeShortsUrl = "https://www.youtube.com/shorts/eWasNsSa42s";
      const el = await fixture(
        html`<o-embed url=${youtubeShortsUrl}></o-embed>`,
      );

      // Check the style tag in shadow DOM has correct CSS fallbacks
      const styleTag = el.shadowRoot?.querySelector("style");
      expect(styleTag?.textContent).toContain("347px");
      expect(styleTag?.textContent).toContain("aspect-ratio: 347 / 616");
      // Should NOT have the default landscape dimensions
      expect(styleTag?.textContent).not.toContain("560px");
      expect(styleTag?.textContent).not.toContain("315px");
    });

    it("gracefully handles undefined URL", async () => {
      // Test with empty string instead of undefined
      const el = await fixture(html`<o-embed url=""></o-embed>`);

      // The component should render an empty shadow DOM when URL is empty
      expect(el.shadowRoot).toBeTruthy();

      // Check that the shadow DOM is effectively empty (no slot or iframe)
      const slot = el.shadowRoot?.querySelector("slot");
      expect(slot).toBeNull();

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeNull();
    });
  });

  describe("generic fallback security attributes", () => {
    it("applies sandbox to generic fallback iframe", async () => {
      const el = await fixture(
        html`<o-embed url="https://example.com/page"></o-embed>`,
      );
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("sandbox")).toBe(
        "allow-scripts allow-same-origin allow-popups",
      );
    });

    it("applies referrerpolicy to generic fallback iframe", async () => {
      const el = await fixture(
        html`<o-embed url="https://example.com/page"></o-embed>`,
      );
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("referrerpolicy")).toBe("no-referrer");
    });

    it("does not apply sandbox to known provider iframes", async () => {
      const el = await fixture(
        html`<o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>`,
      );
      await expectShadowDomEventually(el, (shadow) => {
        return shadow.querySelector("iframe") !== null;
      });
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.hasAttribute("sandbox")).toBe(false);
    });
  });

  describe("iframe title attribute (a11y)", () => {
    it("renders iframe with provider-based title for YouTube", async () => {
      const el = await fixture(
        html`<o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>`,
      );
      await expectShadowDomEventually(el, (shadow) => {
        const iframe = shadow.querySelector("iframe");
        return iframe?.getAttribute("title") === "YouTube embed";
      });
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("title")).toBe("YouTube embed");
    });

    it("renders iframe with generic title for unknown URLs", async () => {
      const el = await fixture(
        html`<o-embed url="https://example.com/video"></o-embed>`,
      );
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("title")).toBe("Embedded content");
    });

    it("uses custom title attribute when provided", async () => {
      const el = await fixture(
        html`<o-embed
          url="https://youtu.be/Bd8_vO5zrjo"
          title="My video"
        ></o-embed>`,
      );
      await expectShadowDomEventually(el, (shadow) => {
        const iframe = shadow.querySelector("iframe");
        return iframe?.getAttribute("title") === "My video";
      });
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("title")).toBe("My video");
    });
  });

  describe("Custom providers and registration", () => {
    const baselineProviderCount = defaultRegistry.listProviders().length;
    const registeredNames: string[] = [];
    const registerTestProvider = (
      provider: Parameters<typeof defaultRegistry.register>[0],
    ) => {
      registeredNames.push(provider.name);
      defaultRegistry.register(provider);
    };

    afterEach(() => {
      while (registeredNames.length > 0) {
        const name = registeredNames.pop();
        if (name) defaultRegistry.unregister(name);
      }
      expect(defaultRegistry.listProviders()).toHaveLength(
        baselineProviderCount,
      );
    });

    it("renders custom provider embed URL without generic sandbox", async () => {
      registerTestProvider({
        canParseUrl: (url) =>
          url.startsWith("https://custom-embed.test/video/"),
        getEmbedUrlFromId: (id) => `https://custom-embed.test/embed/${id}`,
        getIdFromUrl: (url) => url.split("/").pop() ?? "",
        name: "CustomEmbedTest",
      });

      const el = await fixture(
        html`<o-embed url="https://custom-embed.test/video/abc123"></o-embed>`,
      );
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();
      expect(iframe?.getAttribute("src")).toBe(
        "https://custom-embed.test/embed/abc123",
      );
      expect(iframe?.getAttribute("title")).toBe("CustomEmbedTest embed");
      expect(iframe?.getAttribute("width")).toBe("560");
      expect(iframe?.getAttribute("height")).toBe("315");
      expect(iframe?.getAttribute("frameborder")).toBe("0");
      expect(iframe?.hasAttribute("allowfullscreen")).toBe(true);
      expect(iframe?.hasAttribute("sandbox")).toBe(false);
      expect(el.shadowRoot?.querySelector("slot")).toBeTruthy();
    });

    it("invokes custom provider canParseUrl only once per render", async () => {
      let calls = 0;
      registerTestProvider({
        canParseUrl: (url) => {
          if (!url.startsWith("https://single-call.test/")) return false;
          calls += 1;
          return calls === 1;
        },
        getEmbedUrlFromId: (id) => `https://single-call.test/embed/${id}`,
        getIdFromUrl: (url) => url.split("/").pop() ?? "",
        name: "SingleCallCustomTest",
      });

      const el = await fixture(
        html`<o-embed url="https://single-call.test/video/42"></o-embed>`,
      );
      expect(calls).toBe(1);
      expect(el.shadowRoot?.querySelector("iframe")?.getAttribute("src")).toBe(
        "https://single-call.test/embed/42",
      );
    });

    it("handles throwing and empty-id custom providers without crashing", async () => {
      registerTestProvider({
        canParseUrl: (url) => url.startsWith("https://throwing-custom.test/"),
        getEmbedUrlFromId: (id) => `https://throwing-custom.test/embed/${id}`,
        getIdFromUrl: () => {
          throw new Error("URL too long");
        },
        name: "ThrowingCustomTest",
      });
      registerTestProvider({
        canParseUrl: (url) => url.startsWith("https://empty-custom.test/"),
        getEmbedUrlFromId: (id) => `https://empty-custom.test/embed/${id}`,
        getIdFromUrl: () => "",
        name: "EmptyCustomTest",
      });

      const thrown = await fixture(
        html`<o-embed url="https://throwing-custom.test/video"></o-embed>`,
      );
      expect(thrown.shadowRoot?.querySelector("iframe")).toBeNull();
      expect(thrown.shadowRoot?.textContent).toContain("No provider found for");

      const empty = await fixture(
        html`<o-embed url="https://empty-custom.test/video"></o-embed>`,
      );
      expect(empty.shadowRoot?.querySelector("iframe")).toBeNull();
      expect(empty.shadowRoot?.textContent).toContain("No provider found for");
    });

    it("renders tuple-returning custom provider embed URL", async () => {
      registerTestProvider({
        canParseUrl: (url) => url.startsWith("https://custom-tuple.test/"),
        getEmbedUrlFromId: (id, ...args) =>
          `https://custom-tuple.test/embed/${String(args[0])}/${id}`,
        getIdFromUrl: (url) => {
          const parts = new URL(url).pathname.split("/").filter(Boolean);
          return [parts[1] ?? "", parts[0] ?? ""];
        },
        name: "CustomTupleTest",
      });

      const el = await fixture(
        html`<o-embed url="https://custom-tuple.test/clip/xyz789"></o-embed>`,
      );
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();
      expect(iframe?.getAttribute("src")).toBe(
        "https://custom-tuple.test/embed/clip/xyz789",
      );
      expect(iframe?.getAttribute("title")).toBe("CustomTupleTest embed");
    });

    it("rejects custom provider returning an unsafe embed URL", async () => {
      registerTestProvider({
        canParseUrl: (url) => url.startsWith("https://unsafe-custom.test/"),
        getEmbedUrlFromId: () => "javascript:alert(1)",
        getIdFromUrl: () => "unsafe1",
        name: "UnsafeCustomTest",
      });

      const el = await fixture(
        html`<o-embed url="https://unsafe-custom.test/item"></o-embed>`,
      );
      expect(el.shadowRoot?.querySelector("iframe")).toBeNull();
      expect(el.shadowRoot?.textContent).toContain("No provider found for");
    });

    it("does not throw if module is imported when o-embed is already defined", async () => {
      const existing = customElements.get("o-embed");
      expect(existing).toBeDefined();
      await expect(
        import("../src/OEmbedElement.ts?duplicate-test=1"),
      ).resolves.toBeDefined();
      expect(customElements.get("o-embed")).toBe(existing);
    });
  });

  describe("Iframe layout", () => {
    it("renders shadow iframe as block with no baseline gap below it", async () => {
      const el = await fixture(
        html`<o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>`,
      );
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();
      expect(getComputedStyle(iframe as HTMLIFrameElement).display).toBe(
        "block",
      );
      const hostRect = el.getBoundingClientRect();
      const iframeRect = (iframe as HTMLIFrameElement).getBoundingClientRect();
      expect(Math.abs(hostRect.height - iframeRect.height)).toBeLessThanOrEqual(
        1,
      );
    });

    it("ignores inherited white-space: pre-wrap from rich-text editors", async () => {
      const wrapper = await fixture<HTMLElement>(
        html`<div style="white-space: pre-wrap; line-height: 24px;">
          <o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>
        </div>`,
      );
      const el = wrapper.querySelector("o-embed") as OEmbedElement;
      await el.updateComplete;
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();
      expect(getComputedStyle(el).whiteSpace).toBe("normal");
      const hostRect = el.getBoundingClientRect();
      const iframeRect = (iframe as HTMLIFrameElement).getBoundingClientRect();
      expect(Math.abs(hostRect.height - iframeRect.height)).toBeLessThanOrEqual(
        1,
      );
    });

    it("clamps shadow iframe width to narrow containers", async () => {
      const wrapper = await fixture<HTMLElement>(
        html`<div style="width: 360px;">
          <o-embed url="https://vimeo.com/76979871"></o-embed>
        </div>`,
      );
      const el = wrapper.querySelector("o-embed") as OEmbedElement;
      await el.updateComplete;
      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe).toBeTruthy();
      const iframeRect = (iframe as HTMLIFrameElement).getBoundingClientRect();
      expect(iframeRect.width).toBeLessThanOrEqual(360);
    });
  });

  describe("Reactive properties and shared registry", () => {
    it("re-renders when reactive properties change after connect", async () => {
      const el = (await fixture(
        html`<o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>`,
      )) as OEmbedElement;
      el.width = "640";
      el.height = "360";
      el.frameborder = "1";
      el.allowfullscreen = "false";
      await el.updateComplete;

      const iframe = el.shadowRoot?.querySelector("iframe");
      expect(iframe?.getAttribute("width")).toBe("640");
      expect(iframe?.getAttribute("height")).toBe("360");
      expect(iframe?.getAttribute("frameborder")).toBe("1");
      expect(iframe?.hasAttribute("allowfullscreen")).toBe(false);
    });

    it("re-exports the same defaultRegistry singleton as @social-embed/lib", async () => {
      const wcMod = await import("../src/OEmbedElement");
      expect(wcMod.defaultRegistry).toBe(defaultRegistry);
    });

    it("honors built-in provider overrides while preserving Shorts dimensions", async () => {
      const original = defaultRegistry.getProviderByName("YouTube");
      expect(original).toBeDefined();
      if (!original) return;

      try {
        defaultRegistry.register({
          ...original,
          getEmbedUrlFromId: (id) =>
            `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
        });

        const el = (await fixture(
          html`<o-embed
            url="https://www.youtube.com/shorts/eWasNsSa42s"
          ></o-embed>`,
        )) as OEmbedElement;
        const iframe = el.shadowRoot?.querySelector("iframe");
        expect(iframe?.getAttribute("src")).toBe(
          "https://www.youtube-nocookie.com/embed/eWasNsSa42s?rel=0",
        );
        expect(iframe?.getAttribute("width")).toBe("347");
        expect(iframe?.getAttribute("height")).toBe("616");
        expect(iframe?.getAttribute("title")).toBe("YouTube embed");
        expect(iframe?.hasAttribute("sandbox")).toBe(false);
      } finally {
        defaultRegistry.register(original);
      }
    });

    it("falls back safely when a built-in override throws or returns an invalid URL", async () => {
      const original = defaultRegistry.getProviderByName("YouTube");
      expect(original).toBeDefined();
      if (!original) return;

      try {
        defaultRegistry.register({
          ...original,
          getEmbedUrlFromId: () => {
            throw new Error("boom");
          },
        });
        const throwingEl = (await fixture(
          html`<o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>`,
        )) as OEmbedElement;
        expect(throwingEl.shadowRoot?.querySelector("iframe")).toBeNull();
        expect(throwingEl.shadowRoot?.textContent).toContain(
          "No provider found for",
        );

        defaultRegistry.register({
          ...original,
          getEmbedUrlFromId: () => "javascript:alert(1)",
        });
        const invalidEl = (await fixture(
          html`<o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>`,
        )) as OEmbedElement;
        expect(invalidEl.shadowRoot?.querySelector("iframe")).toBeNull();
        expect(invalidEl.shadowRoot?.textContent).toContain(
          "No provider found for",
        );
      } finally {
        defaultRegistry.register(original);
      }
    });

    it("re-renders mounted elements on late register/unregister, cleans up on disconnect, and syncs on reconnect", async () => {
      const name = "LateArchiveTest";
      const el = (await fixture(
        html`<o-embed url="https://archive.example/details/demo-1"></o-embed>`,
      )) as OEmbedElement;
      const peer = (await fixture(
        html`<o-embed url="https://archive.example/details/demo-2"></o-embed>`,
      )) as OEmbedElement;

      expect(
        el.shadowRoot?.querySelector("iframe")?.hasAttribute("sandbox"),
      ).toBe(true);

      const provider = {
        canParseUrl: (url: string) =>
          /^https:\/\/archive\.example\/details\/[-\w]+$/.test(url),
        defaultDimensions: { height: "480", width: "640" },
        getEmbedUrlFromId: (id: string) =>
          `https://archive.example/embed/${id}`,
        getIdFromUrl: (url: string) => url.split("/").pop() ?? "",
        name,
      };

      try {
        defaultRegistry.register(provider);
        await Promise.all([el.updateComplete, peer.updateComplete]);

        const customIframe = el.shadowRoot?.querySelector(
          "iframe",
        ) as HTMLIFrameElement;
        expect(customIframe?.getAttribute("src")).toBe(
          "https://archive.example/embed/demo-1",
        );
        expect(customIframe?.hasAttribute("sandbox")).toBe(false);
        expect(customIframe?.getAttribute("width")).toBe("640");
        expect(customIframe?.getAttribute("height")).toBe("480");
        const rect = customIframe.getBoundingClientRect();
        expect(rect.width).toBeGreaterThan(0);
        expect(rect.height).toBeGreaterThan(0);
        expect(Math.abs(rect.width / rect.height - 640 / 480)).toBeLessThan(
          0.02,
        );
        expect(getComputedStyle(customIframe).aspectRatio).toBe("640 / 480");

        // Explicit JS properties override defaultDimensions; clearing reverts to defaultDimensions.
        el.width = "320";
        el.height = "180";
        await el.updateComplete;
        const propIframe = el.shadowRoot?.querySelector(
          "iframe",
        ) as HTMLIFrameElement;
        const propRect = propIframe.getBoundingClientRect();
        expect(Math.round(propRect.width)).toBe(320);
        expect(Math.round(propRect.height)).toBe(180);

        el.width = "";
        el.height = "";
        await el.updateComplete;
        const revertedIframe = el.shadowRoot?.querySelector(
          "iframe",
        ) as HTMLIFrameElement;
        const revertedRect = revertedIframe.getBoundingClientRect();
        expect(
          Math.abs(revertedRect.width / revertedRect.height - 640 / 480),
        ).toBeLessThan(0.02);
        expect(getComputedStyle(revertedIframe).aspectRatio).toBe("640 / 480");
        expect(
          peer.shadowRoot?.querySelector("iframe")?.getAttribute("src"),
        ).toBe("https://archive.example/embed/demo-2");

        // Disconnect el, mutate registry while detached, verify peer updates and el ignores detached notifications.
        const updateSpy = vi.spyOn(el, "requestUpdate");
        el.remove();
        defaultRegistry.unregister(name);
        await peer.updateComplete;

        expect(updateSpy).not.toHaveBeenCalled();
        expect(
          peer.shadowRoot?.querySelector("iframe")?.hasAttribute("sandbox"),
        ).toBe(true);

        // Reconnect el and verify it syncs against current registry state.
        document.body.append(el);
        await el.updateComplete;
        expect(updateSpy).toHaveBeenCalledTimes(1);

        const fallbackIframe = el.shadowRoot?.querySelector("iframe");
        expect(fallbackIframe?.getAttribute("src")).toBe(
          "https://archive.example/details/demo-1",
        );
        expect(fallbackIframe?.hasAttribute("sandbox")).toBe(true);
        updateSpy.mockRestore();
      } finally {
        defaultRegistry.unregister(name);
        el.remove();
        peer.remove();
      }
    });

    it("lets defaultDimensions override YouTube Shorts defaults when explicitly set", async () => {
      const original = defaultRegistry.getProviderByName("YouTube");
      expect(original).toBeDefined();
      if (!original) return;

      try {
        defaultRegistry.register({
          ...original,
          defaultDimensions: { height: "700", width: "400" },
        });
        const el = (await fixture(
          html`<o-embed
            url="https://www.youtube.com/shorts/eWasNsSa42s"
          ></o-embed>`,
        )) as OEmbedElement;
        const iframe = el.shadowRoot?.querySelector("iframe");
        expect(iframe?.getAttribute("width")).toBe("400");
        expect(iframe?.getAttribute("height")).toBe("700");
      } finally {
        defaultRegistry.register(original);
      }
    });

    it("preserves Spotify tuple handling and Vimeo privacy hash in built-in overrides", async () => {
      const origSpotify = defaultRegistry.getProviderByName("Spotify");
      const origVimeo = defaultRegistry.getProviderByName("Vimeo");
      expect(origSpotify).toBeDefined();
      expect(origVimeo).toBeDefined();
      if (!origSpotify || !origVimeo) return;

      try {
        defaultRegistry.register({
          ...origSpotify,
          getEmbedUrlFromId: (id, type) =>
            `https://open.spotify.com/embed/${typeof type === "string" ? type : "track"}/${id}?utm_source=test`,
        });
        const spotifyEl = (await fixture(
          html`<o-embed
            url="https://open.spotify.com/playlist/37i9dQZF1DZ06evO0AI4xi"
          ></o-embed>`,
        )) as OEmbedElement;
        const spIframe = spotifyEl.shadowRoot?.querySelector("iframe");
        expect(spIframe?.getAttribute("src")).toBe(
          "https://open.spotify.com/embed/playlist/37i9dQZF1DZ06evO0AI4xi?utm_source=test",
        );
        expect(spIframe?.getAttribute("allow")).toBe("encrypted-media");

        defaultRegistry.register({
          ...origSpotify,
          getEmbedUrlFromId: () => {
            throw new Error("spotify boom");
          },
        });
        await spotifyEl.updateComplete;
        expect(spotifyEl.shadowRoot?.querySelector("iframe")).toBeNull();
        expect(spotifyEl.shadowRoot?.textContent).toContain(
          "No provider found for",
        );

        defaultRegistry.register({
          ...origVimeo,
          getEmbedUrlFromId: (id, hash) =>
            typeof hash === "string" && hash
              ? `https://player.vimeo.com/video/${id}?h=${hash}&dnt=1`
              : `https://player.vimeo.com/video/${id}?dnt=1`,
        });
        const vimeoEl = (await fixture(
          html`<o-embed
            url="https://vimeo.com/123456789/abcdef1234"
          ></o-embed>`,
        )) as OEmbedElement;
        const vimeoIframe = vimeoEl.shadowRoot?.querySelector("iframe");
        expect(vimeoIframe?.getAttribute("src")).toBe(
          "https://player.vimeo.com/video/123456789?h=abcdef1234&dnt=1",
        );
        expect(vimeoIframe?.getAttribute("allow")).toContain("encrypted-media");
      } finally {
        defaultRegistry.register(origSpotify);
        defaultRegistry.register(origVimeo);
      }
    });

    it("returns no iframe when renderSpotify() is called directly with an invalid or empty URL", async () => {
      const el = (await fixture(html`<o-embed></o-embed>`)) as OEmbedElement;
      const host = document.createElement("div");
      const { render } = await import("lit");
      render(el.renderSpotify(), host);
      expect(host.querySelector("iframe")).toBeNull();
      expect(host.textContent).toContain("No provider found for");
    });

    it("supports subclassing OEmbedElement with custom rendering", async () => {
      const [{ OEmbedElement: OEmbedCtor }, { html: litHtml }] =
        await Promise.all([import("../src/OEmbedElement"), import("lit")]);
      const tag = "custom-o-embed-subclass-test";
      if (!customElements.get(tag)) {
        class CustomOEmbed extends OEmbedCtor {
          public override renderYouTube() {
            return litHtml`<div data-custom-youtube="true">${this.url}</div>`;
          }
        }
        customElements.define(tag, CustomOEmbed);
      }

      const el = document.createElement(tag) as OEmbedElement;
      el.setAttribute("url", "https://youtu.be/Bd8_vO5zrjo");
      document.body.append(el);
      await el.updateComplete;
      try {
        const marker = el.shadowRoot?.querySelector("[data-custom-youtube]");
        expect(marker?.textContent).toBe("https://youtu.be/Bd8_vO5zrjo");
      } finally {
        el.remove();
      }
    });

    it("locks and emits o-embed-lock when a late override invalidates an active guarded embed", async () => {
      const original = defaultRegistry.getProviderByName("YouTube");
      expect(original).toBeDefined();
      if (!original) return;

      const el = (await fixture(
        html`<o-embed
          activation="click"
          url="https://youtu.be/Bd8_vO5zrjo"
        ></o-embed>`,
      )) as OEmbedElement;
      el.activate();
      await el.updateComplete;
      expect(el.isInteractive).toBe(true);

      let lockEvents = 0;
      el.addEventListener("o-embed-lock", () => {
        lockEvents++;
      });

      try {
        defaultRegistry.register({
          ...original,
          getEmbedUrlFromId: () => "javascript:alert(1)",
        });
        await el.updateComplete;

        expect(el.shadowRoot?.querySelector("iframe")).toBeNull();
        expect(el.isInteractive).toBe(true);
        expect(el.matches(":state(interactive)")).toBe(false);
        expect(el.matches(":state(locked)")).toBe(false);
        expect(el.hasAttribute("tabindex")).toBe(false);
        expect(lockEvents).toBe(1);

        // Outside pointerdown no longer triggers extra lock events after invalidation.
        document.body.dispatchEvent(
          new PointerEvent("pointerdown", { bubbles: true }),
        );
        expect(lockEvents).toBe(1);

        // Restoring a valid provider re-applies the locked guard state cleanly.
        defaultRegistry.register(original);
        await el.updateComplete;
        expect(el.shadowRoot?.querySelector("iframe")).not.toBeNull();
        expect(el.matches(":state(locked)")).toBe(true);
        expect(el.getAttribute("tabindex")).toBe("0");

        // Invalidating while already locked clears guard state without emitting o-embed-lock.
        defaultRegistry.register({
          ...original,
          getEmbedUrlFromId: () => "javascript:alert(1)",
        });
        await el.updateComplete;
        expect(el.shadowRoot?.querySelector("iframe")).toBeNull();
        expect(el.matches(":state(locked)")).toBe(false);
        expect(el.hasAttribute("tabindex")).toBe(false);
        expect(lockEvents).toBe(1);
      } finally {
        defaultRegistry.register(original);
      }
    });

    it("re-locks and emits o-embed-lock when a late register() swaps a guarded iframe src", async () => {
      const name = "GuardSwapTest";
      const el = (await fixture(
        html`<o-embed
          activation="click"
          url="https://swap.example/video/abc"
        ></o-embed>`,
      )) as OEmbedElement;
      expect(
        el.shadowRoot?.querySelector("iframe")?.hasAttribute("sandbox"),
      ).toBe(true);
      el.activate();
      await el.updateComplete;
      expect(el.isInteractive).toBe(true);
      expect(el.matches(":state(interactive)")).toBe(true);

      let lockEvents = 0;
      el.addEventListener("o-embed-lock", () => {
        lockEvents++;
      });

      try {
        defaultRegistry.register({
          canParseUrl: (url) =>
            /^https:\/\/swap\.example\/video\/\w+$/.test(url),
          defaultDimensions: { height: "360", width: "640" },
          getEmbedUrlFromId: (id) => `https://swap.example/embed/${id}`,
          getIdFromUrl: (url) => url.match(/\/video\/(\w+)$/)?.[1] ?? "",
          name,
        });
        await el.updateComplete;

        const iframe = el.shadowRoot?.querySelector("iframe");
        expect(iframe?.getAttribute("src")).toBe(
          "https://swap.example/embed/abc",
        );
        expect(iframe?.hasAttribute("sandbox")).toBe(false);
        expect(el.isInteractive).toBe(false);
        expect(el.matches(":state(locked)")).toBe(true);
        expect(lockEvents).toBe(1);
      } finally {
        defaultRegistry.unregister(name);
        el.remove();
      }
    });

    it("does not reuse stale matched provider when renderVimeo() is called directly", async () => {
      const el = (await fixture(
        html`<o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>`,
      )) as OEmbedElement;
      expect(el.provider?.name).toBe("YouTube");

      const host = document.createElement("div");
      const { render } = await import("lit");
      render(el.renderVimeo(), host);
      expect(host.querySelector("iframe")).toBeNull();
      expect(host.textContent).not.toContain("youtube.com");
    });
  });

  describe("Opt-in interaction guard and CSS parts", () => {
    it("adds part='iframe' to rendered iframes across providers", async () => {
      const urls = [
        "https://youtu.be/Bd8_vO5zrjo",
        "https://vimeo.com/76979871",
        "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
        "https://www.dailymotion.com/video/x8a2ke3",
        "https://edpuzzle.com/media/60eebed0d6188041831a94d0",
        "https://support.wistia.com/medias/e4a27b971d",
        "https://www.loom.com/share/3f0b152c0c324dc7bc0f965b0fd2f6d0",
        "https://example.com/generic",
      ];
      for (const url of urls) {
        const el = (await fixture(
          html`<o-embed url=${url}></o-embed>`,
        )) as OEmbedElement;
        const iframe = el.shadowRoot?.querySelector("iframe");
        expect(iframe?.getAttribute("part")).toBe("iframe");
      }
    });

    it("keeps default embeds immediately interactive with no guard state", async () => {
      const el = (await fixture(
        html`<o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>`,
      )) as OEmbedElement;
      const iframe = el.shadowRoot?.querySelector(
        "iframe",
      ) as HTMLIFrameElement;

      expect(el.isInteractive).toBe(true);
      expect(el.matches(":state(locked)")).toBe(false);
      expect(el.matches(":state(interactive)")).toBe(false);
      expect(el.hasAttribute("tabindex")).toBe(false);
      expect(getComputedStyle(iframe).pointerEvents).toBe("auto");
    });

    it("locks opted-in embeds until click, Enter, or Space and re-locks on Escape or outside pointerdown", async () => {
      const el = (await fixture(
        html`<o-embed
          url="https://youtu.be/Bd8_vO5zrjo"
          activation="click"
        ></o-embed>`,
      )) as OEmbedElement;
      const iframe = el.shadowRoot?.querySelector(
        "iframe",
      ) as HTMLIFrameElement;

      const events: string[] = [];
      el.addEventListener("o-embed-activate", () => events.push("activate"));
      el.addEventListener("o-embed-lock", () => events.push("lock"));

      expect(el.isInteractive).toBe(false);
      expect(el.matches(":state(locked)")).toBe(true);
      expect(el.matches(":state(interactive)")).toBe(false);
      expect(el.getAttribute("tabindex")).toBe("0");
      expect(getComputedStyle(iframe).pointerEvents).toBe("none");

      // Prevented click must not unlock (used by editors on Click 1 selection).
      const cancelled = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      cancelled.preventDefault();
      el.dispatchEvent(cancelled);
      expect(el.isInteractive).toBe(false);
      expect(events).toEqual([]);

      // Normal click unlocks and emits o-embed-activate.
      el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(el.isInteractive).toBe(true);
      expect(el.matches(":state(locked)")).toBe(false);
      expect(el.matches(":state(interactive)")).toBe(true);
      expect(getComputedStyle(iframe).pointerEvents).toBe("auto");
      expect(events).toEqual(["activate"]);

      // Escape re-locks and emits o-embed-lock.
      el.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Escape",
        }),
      );
      expect(el.isInteractive).toBe(false);
      expect(el.matches(":state(locked)")).toBe(true);
      expect(getComputedStyle(iframe).pointerEvents).toBe("none");
      expect(events).toEqual(["activate", "lock"]);

      // Enter unlocks; Space while already interactive is a no-op; outside pointerdown locks.
      el.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
      expect(el.isInteractive).toBe(true);
      expect(events).toEqual(["activate", "lock", "activate"]);

      document.body.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
      expect(el.isInteractive).toBe(false);
      expect(el.matches(":state(locked)")).toBe(true);
      expect(events).toEqual(["activate", "lock", "activate", "lock"]);

      // Space unlocks.
      el.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: " ",
        }),
      );
      expect(el.isInteractive).toBe(true);
      expect(events).toEqual([
        "activate",
        "lock",
        "activate",
        "lock",
        "activate",
      ]);
    });

    it("supports overriding Vimeo dimensions via CSS custom properties", async () => {
      const el = (await fixture(
        html`<o-embed
          url="https://vimeo.com/76979871"
          style="--social-embed-iframe-width: 400px; --social-embed-iframe-height: 225px;"
        ></o-embed>`,
      )) as OEmbedElement;
      const iframe = el.shadowRoot?.querySelector(
        "iframe",
      ) as HTMLIFrameElement;
      expect(getComputedStyle(iframe).width).toBe("400px");
      expect(getComputedStyle(iframe).height).toBe("225px");
    });

    it("scales fixed-pixel iframes proportionally on narrow viewports while keeping Spotify fixed height", async () => {
      const ytWrap = await fixture<HTMLElement>(
        html`<div style="width: 360px;">
          <o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>
        </div>`,
      );
      const ytIframe = ytWrap
        .querySelector("o-embed")
        ?.shadowRoot?.querySelector("iframe") as HTMLIFrameElement;
      const ytRect = ytIframe.getBoundingClientRect();
      expect(ytRect.width).toBeLessThanOrEqual(360);
      expect(Math.abs(ytRect.width / ytRect.height - 560 / 315)).toBeLessThan(
        0.05,
      );

      const spWrap = await fixture<HTMLElement>(
        html`<div style="width: 360px;">
          <o-embed
            url="https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT"
          ></o-embed>
        </div>`,
      );
      const spIframe = spWrap
        .querySelector("o-embed")
        ?.shadowRoot?.querySelector("iframe") as HTMLIFrameElement;
      expect(spIframe.getBoundingClientRect().height).toBe(352);

      // Explicit width/height 100% overrides still win cleanly.
      const overrideWrap = await fixture<HTMLElement>(
        html`<div
          style="width: 360px; aspect-ratio: 16 / 9; --social-embed-iframe-width: 100%; --social-embed-iframe-height: 100%;"
        >
          <o-embed
            url="https://vimeo.com/76979871"
            style="width: 100%; height: 100%;"
          ></o-embed>
        </div>`,
      );
      const ovIframe = overrideWrap
        .querySelector("o-embed")
        ?.shadowRoot?.querySelector("iframe") as HTMLIFrameElement;
      const ovRect = ovIframe.getBoundingClientRect();
      expect(Math.abs(ovRect.width / ovRect.height - 16 / 9)).toBeLessThan(
        0.05,
      );
    });

    it("reflects activation, skips guard on empty/invalid URLs, ignores drag/modifiers/slotted clicks, and resets on reconnect", async () => {
      // Empty and invalid URLs must not be locked or grab tabindex.
      const empty = (await fixture(
        html`<o-embed activation="click"></o-embed>`,
      )) as OEmbedElement;
      expect(empty.matches(":state(locked)")).toBe(false);
      expect(empty.hasAttribute("tabindex")).toBe(false);
      expect(empty.isInteractive).toBe(true);

      const invalid = (await fixture(
        html`<o-embed activation="click" url="not-a-url"></o-embed>`,
      )) as OEmbedElement;
      expect(invalid.matches(":state(locked)")).toBe(false);
      expect(invalid.hasAttribute("tabindex")).toBe(false);
      expect(invalid.isInteractive).toBe(true);

      const el = (await fixture(
        html`<o-embed url="https://youtu.be/Bd8_vO5zrjo"
          ><a href="#caption" id="slot-link">Source</a></o-embed
        >`,
      )) as OEmbedElement;
      el.activation = "click";
      await el.updateComplete;
      expect(el.getAttribute("activation")).toBe("click");
      expect(el.matches(":state(locked)")).toBe(true);

      // Drag exceeding threshold must not unlock.
      el.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          clientX: 10,
          clientY: 10,
        }),
      );
      el.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          clientX: 22,
          clientY: 10,
        }),
      );
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
      expect(el.isInteractive).toBe(false);

      // Modifier-key Enter / Space must not unlock.
      el.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          ctrlKey: true,
          key: " ",
        }),
      );
      el.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
          shiftKey: true,
        }),
      );
      expect(el.isInteractive).toBe(false);

      // Clicking or pressing Enter/Space on a slotted light-DOM child must not unlock.
      const slotLink = el.querySelector("#slot-link") as HTMLAnchorElement;
      slotLink.addEventListener("click", (e) => e.preventDefault());
      slotLink.dispatchEvent(
        new MouseEvent("click", { bubbles: true, button: 0, composed: true }),
      );
      slotLink.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          composed: true,
          key: "Enter",
        }),
      );
      slotLink.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          composed: true,
          key: " ",
        }),
      );
      expect(el.isInteractive).toBe(false);

      // Escape from a slotted child inside an unlocked embed still re-locks.
      el.activate();
      expect(el.isInteractive).toBe(true);
      slotLink.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          composed: true,
          key: "Escape",
        }),
      );
      expect(el.isInteractive).toBe(false);

      // Activate, disconnect -> syncs guard state and emits o-embed-lock;
      // reconnect -> stays locked cleanly.
      el.activate();
      expect(el.isInteractive).toBe(true);
      let disconnectLocks = 0;
      const onDisconnectLock = () => {
        disconnectLocks += 1;
      };
      el.addEventListener("o-embed-lock", onDisconnectLock);
      const parent = el.parentElement;
      el.remove();
      expect(el.isInteractive).toBe(false);
      expect(el.matches(":state(interactive)")).toBe(false);
      expect(disconnectLocks).toBe(1);
      el.removeEventListener("o-embed-lock", onDisconnectLock);
      parent?.appendChild(el);
      await el.updateComplete;
      expect(el.isInteractive).toBe(false);
      expect(el.matches(":state(locked)")).toBe(true);

      // Changing url while unlocked re-locks and emits o-embed-lock.
      el.activate();
      expect(el.isInteractive).toBe(true);
      let urlLocks = 0;
      const onUrlLock = () => {
        urlLocks += 1;
      };
      el.addEventListener("o-embed-lock", onUrlLock);
      el.url = "https://vimeo.com/76979871";
      await el.updateComplete;
      expect(el.isInteractive).toBe(false);
      expect(el.matches(":state(locked)")).toBe(true);
      expect(urlLocks).toBe(1);
      el.removeEventListener("o-embed-lock", onUrlLock);
    });
  });
});
