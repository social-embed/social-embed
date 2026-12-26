# Jest CommonJS (`babel-jest`) Example

Runs pure-ESM `@social-embed/*` and `lit` packages in flag-free CommonJS Jest
with `jsdom`, `babel.config.cjs`, and `transformIgnorePatterns` allowing
`@social-embed` and `lit` modules to transform. Verifies URL conversion, the
shared `defaultRegistry` singleton, and DailyMotion `allow` attributes.

## Run with local workspace packages

From the repository root:

```console
$ node scripts/test-consumers.mjs --only jest-cjs-babel
```

## Run standalone

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install && pnpm test
```
