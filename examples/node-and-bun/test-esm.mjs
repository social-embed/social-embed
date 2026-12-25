import assert from "node:assert/strict";
import {
  convertUrlToEmbedUrl,
  defaultRegistry,
  getProviderFromUrl,
} from "@social-embed/lib";

assert.equal(
  convertUrlToEmbedUrl("https://youtu.be/Bd8_vO5zrjo"),
  "https://www.youtube.com/embed/Bd8_vO5zrjo",
);
assert.equal(
  convertUrlToEmbedUrl("https://vimeo.com/123456789/0a1b2c3d4e?share=copy"),
  "https://player.vimeo.com/video/123456789?h=0a1b2c3d4e",
);
assert.equal(
  getProviderFromUrl("https://www.dailymotion.com/video/x8wipy8")?.name,
  "DailyMotion",
);

const name = "ExampleNodeEsm";
defaultRegistry.register({
  canParseUrl: (url) => url.startsWith("https://node-esm.test/"),
  getEmbedUrlFromId: (id) => `https://node-esm.test/embed/${id}`,
  getIdFromUrl: (url) => url.split("/").pop() ?? "",
  name,
});
assert.equal(
  convertUrlToEmbedUrl("https://node-esm.test/item/1"),
  "https://node-esm.test/embed/1",
);
defaultRegistry.unregister(name);
assert.equal(convertUrlToEmbedUrl("https://node-esm.test/item/1"), "");

console.log("node-and-bun ESM ok");
