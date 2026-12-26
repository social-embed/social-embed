import { defaultRegistry } from "@social-embed/lib";
import { defaultRegistry as wcDefaultRegistry } from "@social-embed/wc";
import { afterEach, expect, test } from "vitest";

const customName = "ExampleVitestBrowser";

afterEach(() => {
  defaultRegistry.unregister(customName);
  document.body.innerHTML = "";
});

test("renders Spotify dimensions and shared custom provider in Chromium", async () => {
  expect(wcDefaultRegistry).toBe(defaultRegistry);

  const spotify = document.createElement("o-embed");
  spotify.setAttribute(
    "url",
    "https://open.spotify.com/track/7Ca8EuTCyU3pjJR4TNOXqs",
  );
  document.body.append(spotify);
  await spotify.updateComplete;

  const spotifyIframe = spotify.shadowRoot?.querySelector("iframe");
  expect(spotifyIframe?.getAttribute("height")).toBe("352");
  expect(spotifyIframe?.getBoundingClientRect().height).toBeCloseTo(352, 0);

  defaultRegistry.register({
    canParseUrl: (url) => url.startsWith("https://example-browser.test/"),
    getEmbedUrlFromId: (id) => `https://example-browser.test/embed/${id}`,
    getIdFromUrl: (url) => url.split("/").pop() ?? "",
    name: customName,
  });

  const custom = document.createElement("o-embed");
  custom.setAttribute("url", "https://example-browser.test/clip/42");
  document.body.append(custom);
  await custom.updateComplete;

  const customIframe = custom.shadowRoot?.querySelector("iframe");
  expect(customIframe?.getAttribute("src")).toBe(
    "https://example-browser.test/embed/42",
  );
  expect(customIframe?.hasAttribute("allowfullscreen")).toBe(true);
  expect(customIframe?.hasAttribute("sandbox")).toBe(false);
});
