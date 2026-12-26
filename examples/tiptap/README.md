# TipTap / ProseMirror Example

Standalone TipTap example (MIT) integrating `<o-embed>` as an atomic block
node with ProseMirror `handlePaste` URL detection and clean HTML serialization.

## Run standalone

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install && pnpm dev
```

## Run with local workspace packages

From the repository root:

```console
$ pnpm run dev:example -- tiptap
```

Run the Playwright E2E suite:

```console
$ node scripts/test-consumers.mjs --only tiptap
```
