/**
 * Global constants injected by Vite at build time.
 */

/** Current git branch name, injected via astro.config.ts define */
declare const __GIT_BRANCH__: string;

declare module "virtual:local-cdn-urls" {
  export const LOCAL_CDN_URLS: {
    lib: string;
    wc: string;
  };
}
