import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

async function workerHarness() {
  const listeners = new Map();
  const deleted = [];
  const cacheNames = ["prava-pwa-static-v2", "prava-pwa-runtime-v1", "unrelated"];
  const caches = {
    keys: async () => cacheNames,
    delete: async (name) => { deleted.push(name); return true; },
    match: async () => new Response("offline"),
  };
  const self = {
    location: { origin: "https://prava.test" },
    addEventListener: (name, handler) => listeners.set(name, handler),
  };
  const source = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  runInNewContext(source, { self, caches, URL, Response, fetch: async () => { throw new Error("offline"); } });
  return { listeners, deleted };
}

test("offline navigation returns the shared fallback instead of account HTML", async () => {
  const { listeners } = await workerHarness();
  let response;
  listeners.get("fetch")({
    request: { url: "https://prava.test/trips/private", method: "GET", mode: "navigate", headers: new Headers() },
    respondWith: (promise) => { response = promise; },
  });
  assert.equal(await (await response).text(), "offline");
});

test("account cache clearing removes legacy Prava caches only", async () => {
  const { listeners, deleted } = await workerHarness();
  let completion;
  listeners.get("message")({ data: { type: "CLEAR_USER_CACHE" }, waitUntil: (promise) => { completion = promise; } });
  await completion;
  assert.deepEqual(deleted, ["prava-pwa-runtime-v1"]);
});
