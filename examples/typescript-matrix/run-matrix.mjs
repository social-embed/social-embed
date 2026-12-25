import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const tscBin = path.resolve("node_modules/.bin/tsc");

const coreChecks = `
import {
  convertUrlToEmbedUrl,
  defaultRegistry,
  type SpotifyType,
} from "@social-embed/lib";
import {
  OEmbedElement,
  defaultRegistry as wcDefaultRegistry,
} from "@social-embed/wc";

const embed: string = convertUrlToEmbedUrl("https://youtu.be/Bd8_vO5zrjo");
const spotifyKind: SpotifyType = "track";
const el: OEmbedElement = document.createElement("o-embed");
el.url = embed;
wcDefaultRegistry.unregister("Never");
defaultRegistry.unregister("Never");

// @ts-expect-error -- convertUrlToEmbedUrl expects string, not number
convertUrlToEmbedUrl(123);
// @ts-expect-error -- SpotifyType rejects unknown kind
const _badKind: SpotifyType = "invalid";
// @ts-expect-error -- OEmbedElement.url is string, not number
el.url = 42;

void spotifyKind;
void _badKind;
`;

const reactChecks = `
import type {} from "@social-embed/wc/react";

export function Video() {
  return (
    <o-embed
      url="https://youtu.be/Bd8_vO5zrjo"
      width="640"
      height="360"
      allowfullscreen="true"
      className="video"
    />
  );
}

export function BadVideo() {
  return (
    // @ts-expect-error -- url prop must be string
    <o-embed url={123} />
  );
}
`;

const matrix = [
  {
    name: "node16-skip-true",
    module: "Node16",
    moduleResolution: "Node16",
    skipLibCheck: true,
    react: false,
  },
  {
    name: "node16-skip-false",
    module: "Node16",
    moduleResolution: "Node16",
    skipLibCheck: false,
    react: false,
  },
  {
    name: "nodenext-skip-true",
    module: "NodeNext",
    moduleResolution: "NodeNext",
    skipLibCheck: true,
    react: false,
  },
  {
    name: "nodenext-skip-false",
    module: "NodeNext",
    moduleResolution: "NodeNext",
    skipLibCheck: false,
    react: false,
  },
  {
    name: "bundler-skip-true",
    module: "ESNext",
    moduleResolution: "bundler",
    skipLibCheck: true,
    react: false,
  },
  {
    name: "bundler-skip-false",
    module: "ESNext",
    moduleResolution: "bundler",
    skipLibCheck: false,
    react: false,
  },
  {
    name: "react19-node16",
    module: "Node16",
    moduleResolution: "Node16",
    skipLibCheck: false,
    react: true,
  },
  {
    name: "react19-nodenext",
    module: "NodeNext",
    moduleResolution: "NodeNext",
    skipLibCheck: false,
    react: true,
  },
  {
    name: "react19-bundler",
    module: "ESNext",
    moduleResolution: "bundler",
    skipLibCheck: false,
    react: true,
  },
];

for (const cfg of matrix) {
  const file = path.join(
    root,
    `.check-${cfg.name}.${cfg.react ? "tsx" : "ts"}`,
  );
  const cfgPath = path.join(root, `.tsconfig-${cfg.name}.json`);
  try {
    writeFileSync(file, cfg.react ? reactChecks : coreChecks, "utf8");
    const tsconfig = {
      compilerOptions: {
        strict: true,
        noEmit: true,
        target: "ES2022",
        lib: ["ES2022", "DOM", "DOM.Iterable"],
        module: cfg.module,
        moduleResolution: cfg.moduleResolution,
        skipLibCheck: cfg.skipLibCheck,
        types: cfg.react ? ["react"] : [],
        ...(cfg.react ? { jsx: "react-jsx" } : {}),
      },
      include: [file],
    };
    writeFileSync(cfgPath, JSON.stringify(tsconfig, null, 2), "utf8");
    execFileSync(tscBin, ["-p", cfgPath], {
      cwd: root,
      stdio: "inherit",
    });
    console.log(`PASS ts-matrix:${cfg.name}`);
  } finally {
    rmSync(file, { force: true });
    rmSync(cfgPath, { force: true });
  }
}
