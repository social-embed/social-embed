# Quill Example

Standalone Quill example (BSD-3-Clause) implementing an `OEmbedBlot` extending
`BlockEmbed`, plain-text URL paste handling, and clean `getSemanticHTML()`.

## Run standalone

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install && pnpm dev
```

## Run with local workspace packages

From the repository root:

```console
$ pnpm run dev:example -- quill
```

Run the Playwright E2E suite:

```console
$ node scripts/test-consumers.mjs --only quill
```
