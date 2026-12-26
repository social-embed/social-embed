# TypeScript Matrix Example

Runs `tsc` against `@social-embed/lib`, `@social-embed/wc`, and opt-in React 19
JSX types (`@social-embed/wc/react`) across `Node16`, `NodeNext`, and `bundler`
module resolution with `skipLibCheck` both `true` and `false`.

## Run with local workspace packages

From the repository root:

```console
$ node scripts/test-consumers.mjs --only typescript-matrix
```

## Run standalone

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install && pnpm test
```
