# Lexical Example

Standalone vanilla Lexical example (MIT) implementing a block `DecoratorNode`
for `<o-embed>`, `PASTE_COMMAND` URL detection, and `@lexical/html` round-trip
serialization.

## Run standalone

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install && pnpm dev
```

## Run with local workspace packages

From the repository root:

```console
$ pnpm run dev:example -- lexical
```

Run the Playwright E2E suite:

```console
$ node scripts/test-consumers.mjs --only lexical
```
