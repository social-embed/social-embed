# Quill 2 Example

Standalone Quill 2 example (BSD-3-Clause) implementing an `OEmbedBlot` extending
`BlockEmbed`, plain-text URL paste handling, and clean `getSemanticHTML()`.

## Run standalone

```console
$ pnpm install
$ pnpm dev
```

## Run with local workspace packages

From the repository root:

```console
$ pnpm run dev:example -- quill
$ node scripts/test-consumers.mjs --only quill
```
