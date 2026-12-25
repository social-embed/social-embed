import type { IncomingMessage, ServerResponse } from "node:http";
import { describe, expect, it, vi } from "vitest";
import { examplesEmbedIntegration } from "./astro-examples-embed";

type Middleware = (
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
) => void;

function createMiddleware(): Middleware {
  const integration = examplesEmbedIntegration();
  let captured: Middleware | undefined;
  const setup = integration.hooks["astro:server:setup"] as (args: {
    server: { middlewares: { use: (fn: Middleware) => void } };
  }) => void;
  setup({
    server: {
      middlewares: {
        use: (fn) => {
          captured = fn;
        },
      },
    },
  });
  if (!captured) throw new Error("Middleware was not registered");
  return captured;
}

describe("examplesEmbedIntegration", () => {
  it("calls next() for malformed URLs outside /examples-embed/ without decoding", () => {
    const middleware = createMiddleware();
    const next = vi.fn();
    const end = vi.fn();
    const res = { end, statusCode: 200 } as unknown as ServerResponse;

    middleware({ url: "/docs/%E0%A4%A" } as IncomingMessage, res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(end).not.toHaveBeenCalled();
  });

  it("returns 400 on malformed percent-encoding under /examples-embed/", () => {
    const middleware = createMiddleware();
    const next = vi.fn();
    const end = vi.fn();
    const res = { end, statusCode: 200 } as unknown as ServerResponse;

    middleware(
      { url: "/examples-embed/%E0%A4%A" } as IncomingMessage,
      res,
      next,
    );
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(400);
    expect(end).toHaveBeenCalledWith("Bad request");
  });

  it("logs a warning when .examples-embed/ is missing during build", async () => {
    const integration = examplesEmbedIntegration({
      stageRoot: "/tmp/se-definitely-missing-examples-embed",
    });
    const warn = vi.fn();
    const info = vi.fn();
    const buildDone = integration.hooks["astro:build:done"];
    if (!buildDone) throw new Error("astro:build:done hook not registered");
    type BuildDoneArgs = Parameters<typeof buildDone>[0];
    await buildDone({
      assets: new Map(),
      collections: {},
      dir: new URL("file:///tmp/se-nonexistent-out/"),
      logger: { info, warn } as unknown as BuildDoneArgs["logger"],
      pages: [],
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(info).not.toHaveBeenCalled();
  });
});
