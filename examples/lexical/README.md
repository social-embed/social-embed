# Lexical Example

Standalone vanilla Lexical example (MIT) implementing a block `DecoratorNode`
for `<o-embed>`, `PASTE_COMMAND` URL detection, and `@lexical/html` round-trip
serialization.

## Run standalone

```console
$ pnpm install
$ pnpm dev
```

## Run with local workspace packages

From the repository root:

```console
$ pnpm run dev:example -- lexical
$ node scripts/test-consumers.mjs --only lexical
```
