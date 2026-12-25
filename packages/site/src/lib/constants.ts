/**
 * URL pools for playground reroll functionality.
 * Each provider has a list of example URLs that can be randomly selected.
 */

export type ProviderType =
  | "youtube"
  | "youtube-shorts"
  | "vimeo"
  | "spotify-track"
  | "spotify-playlist"
  | "spotify-album"
  | "spotify-artist"
  | "spotify-show"
  | "spotify-episode"
  | "dailymotion"
  | "edpuzzle"
  | "loom"
  | "wistia";

/**
 * Providers excluded from global ("all") random URL pools because their
 * embeds return 403 Forbidden for generic cross-origin requests. They remain
 * available when explicitly selected by provider.
 */
export const GLOBAL_REROLL_EXCLUDED_PROVIDERS: ReadonlySet<ProviderType> =
  new Set(["dailymotion", "edpuzzle"]);

/**
 * URL pools per provider - used for random URL selection in playground.
 * Add more URLs to increase variety when rerolling.
 */
export const URL_POOLS: Record<ProviderType, readonly string[]> = {
  dailymotion: [
    "https://www.dailymotion.com/video/x7znrd0",
    "https://www.dailymotion.com/video/x8qlyry",
    "https://www.dailymotion.com/video/x8sglem",
    "https://www.dailymotion.com/video/x8reryh",
    "https://www.dailymotion.com/video/x8wipy8",
    "https://www.dailymotion.com/video/x8canb1",
    "https://www.dailymotion.com/video/x92viaw",
    "https://www.dailymotion.com/video/x4tuvv",
    "https://www.dailymotion.com/video/x4tuox",
  ],
  edpuzzle: ["https://edpuzzle.com/media/614e043c70f76141bae09d68"],
  loom: [
    "https://www.loom.com/share/6670e3eba3c84dc09ada8306c7138075",
    // TODO: Add more Loom URLs
  ],
  "spotify-album": ["https://open.spotify.com/album/4hg4cR8QMbE0xuvoxoA6DX"],
  "spotify-artist": ["https://open.spotify.com/artist/16s0YTFcyjP4kgFwt7ktrY"],
  "spotify-episode": [
    "https://open.spotify.com/episode/0Bx6gWK755bUoM238X2Ma1",
  ],
  "spotify-playlist": [
    "https://open.spotify.com/playlist/37i9dQZF1DZ06evO0AI4xi",
  ],
  "spotify-show": ["https://open.spotify.com/show/2MAi0BvDc6GTFvKFPXnkCL"],
  "spotify-track": ["https://open.spotify.com/track/7Ca8EuTCyU3pjJR4TNOXqs"],
  vimeo: [
    "https://vimeo.com/134668506",
    "https://vimeo.com/283977617",
    "https://vimeo.com/277797585",
    "https://vimeo.com/261536886",
    "https://vimeo.com/229279077",
    "https://vimeo.com/185938462",
  ],
  wistia: [
    "https://support.wistia.com/medias/26sk4lmiix",
    // TODO: Add more Wistia URLs
  ],
  youtube: [
    "https://youtu.be/FTQbiNvZqaY",
    "https://www.youtube.com/watch?v=EJxwWpaGoJs",
    // NASA videos
    "https://www.youtube.com/watch?v=S9HdPi9Ikhk",
    "https://www.youtube.com/watch?v=4czjS9h4Fpg",
    "https://www.youtube.com/watch?v=SvaG0xDdP8g",
    "https://www.youtube.com/watch?v=DydmaedDIhE",
    "https://www.youtube.com/watch?v=p0xBhGLLnbQ",
    "https://www.youtube.com/watch?v=2mHsTKvAuZc",
    "https://www.youtube.com/watch?v=EI_4QDByiW4",
    "https://www.youtube.com/watch?v=qE0g4wgqKbQ",
    "https://www.youtube.com/watch?v=mwnvrkNzdeQ",
    "https://www.youtube.com/watch?v=myPMtuk_XSI",
    "https://www.youtube.com/watch?v=yjpYzFtxfjU",
    "https://www.youtube.com/watch?v=FV-0f4NfQ60",
    "https://www.youtube.com/watch?v=-po6WQ-wDd0",
    "https://www.youtube.com/watch?v=nDZGL1xsqzs",
    "https://www.youtube.com/watch?v=91OmO2YMiDM",
    "https://www.youtube.com/watch?v=Ok3sKLa0-qA",
    "https://www.youtube.com/watch?v=FVaADXhnxuE",
  ],
  "youtube-shorts": [
    "https://www.youtube.com/shorts/eWasNsSa42s",
    "https://www.youtube.com/shorts/y6J0q7yl1_k",
    "https://www.youtube.com/shorts/wVO0dvjAiFk",
    "https://www.youtube.com/shorts/OuLpkNLNg04",
    "https://www.youtube.com/shorts/DEhuoSFiYl8",
    "https://www.youtube.com/shorts/4N4RKIvEi88",
    "https://www.youtube.com/shorts/w-r97Y7wqMc",
    "https://www.youtube.com/shorts/1FdAfMD5ffE",
  ],
};

/**
 * URL patterns for detecting provider type from a URL.
 */
export const PROVIDER_PATTERNS: Record<ProviderType, RegExp> = {
  dailymotion: /(?:dailymotion\.com\/video\/|dai\.ly\/)/i,
  edpuzzle: /edpuzzle\.com\/media\//i,
  loom: /loom\.com\/share\//i,
  "spotify-album": /open\.spotify\.com\/album\//i,
  "spotify-artist": /open\.spotify\.com\/artist\//i,
  "spotify-episode": /open\.spotify\.com\/episode\//i,
  "spotify-playlist": /open\.spotify\.com\/playlist\//i,
  "spotify-show": /open\.spotify\.com\/show\//i,
  "spotify-track": /open\.spotify\.com\/track\//i,
  vimeo: /vimeo\.com\/\d+/i,
  wistia: /wistia\.com\/medias\//i,
  youtube: /(?:youtube\.com\/watch|youtu\.be\/)/i,
  "youtube-shorts": /youtube\.com\/shorts\//i,
};

/**
 * Order matters - youtube-shorts must be checked before youtube.
 */
export const PROVIDER_CHECK_ORDER: readonly ProviderType[] = [
  "youtube-shorts",
  "youtube",
  "vimeo",
  "spotify-album",
  "spotify-artist",
  "spotify-episode",
  "spotify-playlist",
  "spotify-show",
  "spotify-track",
  "dailymotion",
  "edpuzzle",
  "loom",
  "wistia",
];
