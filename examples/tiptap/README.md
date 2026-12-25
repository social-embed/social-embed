# TipTap 3 / ProseMirror Example

Standalone TipTap 3 example (MIT) integrating `<o-embed>` as an atomic block
node with ProseMirror `handlePaste` URL detection and clean HTML serialization.

## Run standalone

```console
$ pnpm install
$ pnpm dev
```

## Run with local workspace packages

From the repository root:

```console
$ pnpm run dev:example -- tiptap
$ node scripts/test-consumers.mjs --only tiptap
```
