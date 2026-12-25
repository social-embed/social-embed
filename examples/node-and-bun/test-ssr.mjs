import assert from "node:assert/strict";
import { defaultRegistry as libRegistry } from "@social-embed/lib";
import { OEmbedElement, defaultRegistry as wcRegistry } from "@social-embed/wc";

assert.equal(typeof OEmbedElement, "function");
assert.equal(wcRegistry, libRegistry);

console.log("node-and-bun SSR import @social-embed/wc ok");
