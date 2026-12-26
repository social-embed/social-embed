const assert = require("node:assert/strict");
const { convertUrlToEmbedUrl, defaultRegistry } = require("@social-embed/lib");

assert.equal(
  convertUrlToEmbedUrl("https://youtu.be/Bd8_vO5zrjo"),
  "https://www.youtube.com/embed/Bd8_vO5zrjo",
);
assert.equal(typeof defaultRegistry.register, "function");
assert.equal(typeof defaultRegistry.unregister, "function");

console.log("node require(esm) @social-embed/lib ok");
