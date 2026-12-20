# social-embed

> Turn YouTube, YouTube Shorts, Vimeo, Spotify, Loom, Wistia, EdPuzzle, and DailyMotion links into video IDs, iframe embed URLs, or `<o-embed>` players. No API key, no server.

[![npm version](https://img.shields.io/npm/v/@social-embed/lib.svg?style=flat)](https://www.npmjs.com/package/@social-embed/lib)
[![npm version](https://img.shields.io/npm/v/@social-embed/wc.svg?style=flat)](https://www.npmjs.com/package/@social-embed/wc)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

`social-embed` ships two focused packages:

- **[`@social-embed/lib`](https://social-embed.org/lib/)** (~2 kB gzipped, zero dependencies): media URL parser, ID extractor, and embed URL converter for JavaScript and TypeScript.
- **[`@social-embed/wc`](https://social-embed.org/wc/)** (~10 kB gzipped, built with [Lit](https://lit.dev/)): [`<o-embed>`](https://social-embed.org/wc/api-reference/OEmbedElement/) Custom Element to store embeds consistently and render them natively via standards-compliant [Custom Elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements) ([WICG](https://github.com/WICG/webcomponents), [caniuse](https://caniuse.com/?search=Custom+Elements)).

Both packages work offline with static pattern matching: no API key, no server, and no oEmbed network calls.

## Quick Start

### JavaScript Library (`@social-embed/lib`)

Requires Node 22 or later when run server-side.

```console
$ npm install @social-embed/lib
```

```javascript
import {
  convertUrlToEmbedUrl,
  getProviderFromUrl,
  getYouTubeIdFromUrl,
} from "@social-embed/lib";

const url = "https://youtu.be/Bd8_vO5zrjo";

getProviderFromUrl(url)?.name; // "YouTube"
getYouTubeIdFromUrl(url); // "Bd8_vO5zrjo"
convertUrlToEmbedUrl(url); // "https://www.youtube.com/embed/Bd8_vO5zrjo"
```

### Web Component (`@social-embed/wc`)

Drop `<o-embed>` into any HTML page with no build step:

```html
<script type="module" src="https://esm.sh/@social-embed/wc"></script>
<o-embed url="https://www.youtube.com/watch?v=Bd8_vO5zrjo"></o-embed>
```

Or install from npm:

```console
$ npm install @social-embed/wc
```

```javascript
import "@social-embed/wc";
```

[Try it on CodePen](https://codepen.io/attachment/pen/poRRwdy) | [Live Examples](https://social-embed.org/wc/) | [Web Component Playground](https://social-embed.org/wc/playground/) | [URL Parser Playground](https://social-embed.org/lib/playground/) | [API Reference](https://social-embed.org/lib/api-reference/)

## Store URLs, Not Embed Code

What you used to store in your database:

```html
<iframe width="560" height="315"
  src="https://www.youtube.com/embed/Bd8_vO5zrjo"
  frameborder="0"
  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
  allowfullscreen></iframe>
```

What you store now:

```html
<o-embed url="https://www.youtube.com/watch?v=Bd8_vO5zrjo"></o-embed>
```

The original URL stays intact in your database or markup. Provider detection, embed URL construction, and iframe rendering happen when the page renders.

Even storing only an extracted ID can drop required playback parameters. For example, unlisted Vimeo URLs carry a privacy hash:

```text
Input:  https://vimeo.com/123456789/0a1b2c3d4e
Output: https://player.vimeo.com/video/123456789?h=0a1b2c3d4e
```

Keeping the original URL means existing content benefits automatically when parser fixes ship, without running database migrations.

## Benefits

- **No API key, no server, no oEmbed network calls**: embed URL conversion runs locally with static pattern matching.
- **No backend required**: works in browsers, Node.js, and build pipelines.
- **Zero dependencies (`@social-embed/lib`)**: ~2 kB gzipped parser; ~10 kB gzipped for `@social-embed/wc` (includes Lit).
- **Framework-agnostic**: native Custom Elements work in plain HTML, React, Vue, Svelte, Astro, and Markdown/MDX.
- **Portable storage**: store `<o-embed url="...">` instead of raw `<iframe>` HTML blobs.
- **Extensible parser**: register [custom providers](https://social-embed.org/lib/providers/#adding-a-custom-provider) in `@social-embed/lib` by implementing the [`EmbedProvider`](https://social-embed.org/lib/api-reference/registry/EmbedProvider/) interface.

## What It Is Not For

- **Social post embeds**: Twitter/X, Instagram, and TikTok are not supported.
- **oEmbed protocol fetching**: despite the name, `social-embed` does not call external oEmbed APIs or fetch titles, descriptions, or thumbnails.
- **Untrusted URL sandboxing**: the [generic fallback](https://social-embed.org/wc/providers/generic/) in `<o-embed>` renders syntactically valid URLs as iframes. Validate user-submitted URLs server-side with [`getProviderFromUrl()`](https://social-embed.org/lib/api-reference/universal/getProviderFromUrl/) to allow only known providers. See [Security & validation](https://social-embed.org/security-and-validation/).
- **No-JS rendering**: `<o-embed>` requires JavaScript to upgrade and render the iframe. Put fallback links inside the [default slot](https://social-embed.org/wc/api-reference/slots/default/) for non-JS contexts. See [Accessibility & fallbacks](https://social-embed.org/wc/accessibility/).

## Supported Platforms

| Platform | URL Examples |
| --- | --- |
| [YouTube](https://social-embed.org/wc/providers/youtube/) | `youtube.com/watch?v=ID`, `youtu.be/ID`, `youtube.com/shorts/ID` |
| [Vimeo](https://social-embed.org/wc/providers/vimeo/) | `vimeo.com/ID`, `vimeo.com/ID/HASH` (unlisted), `vimeo.com/channels/staff/ID` |
| [Spotify](https://social-embed.org/wc/providers/spotify/) | `open.spotify.com/track/ID`, `spotify:track:ID` |
| [Loom](https://social-embed.org/wc/providers/loom/) | `loom.com/share/ID` |
| [Wistia](https://social-embed.org/wc/providers/wistia/) | `support.wistia.com/medias/ID`, `fast.wistia.net/embed/iframe/ID` |
| [EdPuzzle](https://social-embed.org/wc/providers/edpuzzle/) | `edpuzzle.com/media/ID` |
| [DailyMotion](https://social-embed.org/wc/providers/dailymotion/) | `dailymotion.com/video/ID` |

See the full [provider reference](https://social-embed.org/wc/providers/youtube/) and [API reference](https://social-embed.org/lib/api-reference/) at [social-embed.org](https://social-embed.org/).

## Packages

| Package | Description | Status | Links |
| --- | --- | --- | --- |
| **@social-embed/lib** | URL parsing, ID extraction, and embed URL generation | API in development | [Docs](https://social-embed.org/lib/) · [API](https://social-embed.org/lib/api-reference/) · [Playground](https://social-embed.org/lib/playground/) · [npm](https://www.npmjs.com/package/@social-embed/lib) |
| **@social-embed/wc** | `<o-embed>` Custom Element for rendering embeds | Stable | [Docs](https://social-embed.org/wc/) · [API](https://social-embed.org/wc/api-reference/) · [Playground](https://social-embed.org/wc/playground/) · [npm](https://www.npmjs.com/package/@social-embed/wc) |

## Use Cases

- **[Rich text editors](https://social-embed.org/integration-patterns/#rich-text-editors)**: one Tiptap, ProseMirror, or CKEditor 5 node (`mediaEmbed: { elementName: "o-embed" }`) instead of one extension per provider.
- **[Markdown and MDX](https://social-embed.org/integration-patterns/#markdown-and-mdx)**: `<o-embed>` survives parsing, stays readable in source, and upgrades in the browser.
- **[CMS and database content](https://social-embed.org/integration-patterns/#database-and-cms-content)**: store one tag or plain URL column. Update the library instead of migrating stored HTML.
- **[Static HTML and demos](https://social-embed.org/getting-started/#cdn-quick-start)**: load from a CDN with zero build configuration.

## Browser Support

Works in modern browsers that support [Custom Elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements) ([WICG](https://github.com/WICG/webcomponents), [caniuse](https://caniuse.com/?search=Custom+Elements)).

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](.github/CONTRIBUTING.md) for the gates, tests, and commit format.

## License

MIT
