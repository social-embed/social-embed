/**
 * Provider-focused preset code examples for the playground.
 */

export interface Preset {
  id: string;
  name: string;
  description: string;
  code: string;
}

const WC_SCRIPT = '<script type="module" src="{{WC_URL}}"></script>';

export const PRESETS: Preset[] = [
  {
    code: `<!DOCTYPE html>
<html>
<head>
  ${WC_SCRIPT}
  <style>
    body { font-family: system-ui; }
    o-embed { max-width: 560px; }
  </style>
</head>
<body>
  <h2>YouTube Video</h2>
  <o-embed url="https://www.youtube.com/watch?v=EJxwWpaGoJs"></o-embed>
</body>
</html>`,
    description: "Embed a YouTube video with the <o-embed> component",
    id: "youtube",
    name: "YouTube",
  },
  {
    code: `<!DOCTYPE html>
<html>
<head>
  ${WC_SCRIPT}
  <style>
    body { font-family: system-ui; }
    o-embed { max-width: 560px; }
  </style>
</head>
<body>
  <h2>YouTube Shorts</h2>
  <o-embed url="https://www.youtube.com/shorts/eWasNsSa42s"></o-embed>
</body>
</html>`,
    description: "Embed a YouTube Shorts video",
    id: "youtube-shorts",
    name: "YouTube Shorts",
  },
  {
    code: `<!DOCTYPE html>
<html>
<head>
  ${WC_SCRIPT}
  <style>
    body { font-family: system-ui; }
    o-embed { max-width: 400px; }
  </style>
</head>
<body>
  <h2>Spotify Track</h2>
  <o-embed url="https://open.spotify.com/track/7Ca8EuTCyU3pjJR4TNOXqs"></o-embed>
</body>
</html>`,
    description: "Embed a Spotify track",
    id: "spotify-track",
    name: "Spotify Track",
  },
  {
    code: `<!DOCTYPE html>
<html>
<head>
  ${WC_SCRIPT}
  <style>
    body { font-family: system-ui; }
    o-embed { max-width: 400px; }
  </style>
</head>
<body>
  <h2>Spotify Playlist</h2>
  <o-embed url="https://open.spotify.com/playlist/37i9dQZF1DZ06evO0AI4xi"></o-embed>
</body>
</html>`,
    description: "Embed a Spotify playlist",
    id: "spotify-playlist",
    name: "Spotify Playlist",
  },
  {
    code: `<!DOCTYPE html>
<html>
<head>
  ${WC_SCRIPT}
  <style>
    body { font-family: system-ui; }
    o-embed { max-width: 560px; }
  </style>
</head>
<body>
  <h2>Vimeo Video</h2>
  <o-embed url="https://vimeo.com/134668506"></o-embed>
</body>
</html>`,
    description: "Embed a Vimeo video",
    id: "vimeo",
    name: "Vimeo",
  },
  {
    code: `<!DOCTYPE html>
<html>
<head>
  ${WC_SCRIPT}
  <style>
    body { font-family: system-ui; }
    o-embed { max-width: 560px; }
  </style>
</head>
<body>
  <h2>DailyMotion Video</h2>
  <o-embed url="https://www.dailymotion.com/video/x7znrd0"></o-embed>
</body>
</html>`,
    description: "Embed a DailyMotion video",
    id: "dailymotion",
    name: "DailyMotion",
  },
  {
    code: `<!DOCTYPE html>
<html>
<head>
  ${WC_SCRIPT}
  <style>
    body { font-family: system-ui; }
    o-embed { max-width: 560px; }
  </style>
</head>
<body>
  <h2>Loom Video</h2>
  <o-embed url="https://www.loom.com/share/6670e3eba3c84dc09ada8306c7138075"></o-embed>
</body>
</html>`,
    description: "Embed a Loom screen recording",
    id: "loom",
    name: "Loom",
  },
  {
    code: `<!DOCTYPE html>
<html>
<head>
  ${WC_SCRIPT}
  <style>
    body { font-family: system-ui; }
    o-embed { max-width: 560px; }
  </style>
</head>
<body>
  <h2>EdPuzzle Video</h2>
  <o-embed url="https://edpuzzle.com/media/614e043c70f76141bae09d68"></o-embed>
</body>
</html>`,
    description: "Embed an EdPuzzle interactive video",
    id: "edpuzzle",
    name: "EdPuzzle",
  },
  {
    code: `<!DOCTYPE html>
<html>
<head>
  ${WC_SCRIPT}
  <style>
    body { font-family: system-ui; }
    o-embed { max-width: 560px; }
  </style>
</head>
<body>
  <h2>Wistia Video</h2>
  <o-embed url="https://support.wistia.com/medias/26sk4lmiix"></o-embed>
</body>
</html>`,
    description: "Embed a Wistia video",
    id: "wistia",
    name: "Wistia",
  },
  {
    code: `<!DOCTYPE html>
<html>
<head>
  ${WC_SCRIPT}
  <style>
    body { font-family: system-ui; }
    .grid { display: grid; gap: 20px; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }
    o-embed { max-width: 100%; }
  </style>
</head>
<body>
  <h2>Multiple Embeds</h2>
  <div class="grid">
    <o-embed url="https://www.youtube.com/watch?v=EJxwWpaGoJs"></o-embed>
    <o-embed url="https://vimeo.com/134668506"></o-embed>
  </div>
</body>
</html>`,
    description: "Display multiple embedded videos in a grid",
    id: "multiple",
    name: "Multiple Embeds",
  },
  {
    code: `<!DOCTYPE html>
<html>
<head>
  <script type="module">
    import { defaultRegistry } from "{{WC_URL}}";

    defaultRegistry.register({
      name: "InternetArchive",
      defaultDimensions: { width: "640", height: "360" },
      canParseUrl: (url) => /^https:\\/\\/archive\\.org\\/details\\/[A-Za-z0-9][\\w.-]*/.test(url),
      getIdFromUrl: (url) => url.match(/\\/details\\/([A-Za-z0-9][\\w.-]*)/)?.[1] ?? "",
      getEmbedUrlFromId: (id) => \`https://archive.org/embed/\${id}\`,
    });
  </script>
  <style>
    body { font-family: system-ui; }
    o-embed { max-width: 640px; }
  </style>
</head>
<body>
  <h2>Custom Provider (Internet Archive)</h2>
  <o-embed url="https://archive.org/details/BigBuckBunny_124"></o-embed>
</body>
</html>`,
    description: "Register a custom provider on defaultRegistry",
    id: "custom-provider",
    name: "Custom Provider",
  },
  {
    code: `<!DOCTYPE html>
<html>
<head>
  <script type="module">
    import { defaultRegistry } from "{{WC_URL}}";

    const youtube = defaultRegistry.getProviderByName("YouTube");
    if (youtube) {
      defaultRegistry.register({
        ...youtube,
        getEmbedUrlFromId: (id) =>
          \`https://www.youtube-nocookie.com/embed/\${id}?rel=0\`,
      });
    }
  </script>
  <style>
    body { font-family: system-ui; }
    o-embed { max-width: 560px; }
  </style>
</head>
<body>
  <h2>Customized YouTube (youtube-nocookie.com)</h2>
  <o-embed url="https://www.youtube.com/watch?v=EJxwWpaGoJs"></o-embed>
</body>
</html>`,
    description:
      "Override the built-in YouTube provider to use youtube-nocookie.com",
    id: "customize-youtube",
    name: "Customize YouTube",
  },
];

export const DEFAULT_PRESET = PRESETS[0];

export function getPresetById(id: string): Preset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}
