import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

type WorkerEvent = {
  waitUntil?: (task: Promise<unknown>) => void;
  request?: { method: string; mode: string; url: string };
  respondWith?: (task: Promise<Response>) => void;
};

function loadWorker(fetchImpl: typeof fetch, offlinePage: Response) {
  const listeners = new Map<string, (event: WorkerEvent) => void>();
  const cache = {
    add: vi.fn(async () => undefined),
    match: vi.fn(async () => offlinePage),
  };
  const caches = {
    open: vi.fn(async () => cache),
  };
  const self = {
    addEventListener: vi.fn((type: string, listener: (event: WorkerEvent) => void) => {
      listeners.set(type, listener);
    }),
    skipWaiting: vi.fn(async () => undefined),
    clients: { claim: vi.fn(async () => undefined) },
  };
  const source = readFileSync(join(process.cwd(), "public", "service-worker.js"), "utf8");

  runInNewContext(source, { self, caches, fetch: fetchImpl, Response, URL });
  return { listeners, cache, caches, self };
}

describe("static offline service worker", () => {
  it("pre-caches only the public offline page", async () => {
    const { listeners, cache, caches, self } = loadWorker(
      vi.fn(async () => new Response("online")),
      new Response("offline"),
    );
    let installTask: Promise<unknown> | undefined;
    listeners.get("install")?.({ waitUntil: (task: Promise<unknown>) => { installTask = task; } });
    await installTask;

    expect(caches.open).toHaveBeenCalledWith("athleat-offline");
    expect(cache.add).toHaveBeenCalledTimes(1);
    expect(cache.add).toHaveBeenCalledWith("/offline.html");
    expect(self.skipWaiting).toHaveBeenCalledOnce();
  });

  it("serves the static page only after a navigation request fails", async () => {
    const offlinePage = new Response("offline page");
    const networkFetch = vi.fn(async () => { throw new TypeError("offline"); });
    const { listeners, cache } = loadWorker(networkFetch, offlinePage);
    let responseTask: Promise<Response> | undefined;
    listeners.get("fetch")?.({
      request: { method: "GET", mode: "navigate", url: "https://athleat.example/nutrition" },
      respondWith: (task: Promise<Response>) => { responseTask = task; },
    });

    await expect(responseTask).resolves.toBe(offlinePage);
    expect(networkFetch).toHaveBeenCalledOnce();
    expect(cache.match).toHaveBeenCalledWith("/offline.html");
  });

  it("leaves API, write, and online requests network-only", async () => {
    const networkResponse = new Response("online page");
    const networkFetch = vi.fn(async () => networkResponse);
    const { listeners, cache } = loadWorker(networkFetch, new Response("offline page"));
    const respondWith = vi.fn();
    const fetchListener = listeners.get("fetch");

    fetchListener?.({ request: { method: "POST", mode: "navigate", url: "https://athleat.example/login" }, respondWith });
    fetchListener?.({ request: { method: "GET", mode: "cors", url: "https://athleat.example/api/nutrition/search" }, respondWith });
    let responseTask: Promise<Response> | undefined;
    fetchListener?.({
      request: { method: "GET", mode: "navigate", url: "https://athleat.example/login" },
      respondWith: (task: Promise<Response>) => { responseTask = task; },
    });

    await expect(responseTask).resolves.toBe(networkResponse);
    expect(respondWith).not.toHaveBeenCalled();
    expect(networkFetch).toHaveBeenCalledOnce();
    expect(cache.match).not.toHaveBeenCalled();
  });

  it.each(["/api", "/api/account/export?kind=account", "/manifest.webmanifest"])(
    "lets the browser handle a direct navigation to %s",
    (path) => {
      const networkFetch = vi.fn(async () => new Response("online"));
      const { listeners, caches } = loadWorker(networkFetch, new Response("offline page"));
      const respondWith = vi.fn();

      listeners.get("fetch")?.({
        request: { method: "GET", mode: "navigate", url: `https://athleat.example${path}` },
        respondWith,
      });

      expect(respondWith).not.toHaveBeenCalled();
      expect(networkFetch).not.toHaveBeenCalled();
      expect(caches.open).not.toHaveBeenCalled();
    },
  );
});
