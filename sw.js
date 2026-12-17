"use strict";
/* Service worker: makes Mini Arcade work offline and installable (registered by app/shell.js, only over http(s)).
 * Install: caches index.html plus every <link href> / <script src> it lists, the manifest and the icons,
 * so a new game is picked up automatically as soon as it is added to index.html.
 * Fetch: network first (so an update shows up on the next load), falling back to the cache when offline
 * or when the network takes longer than a few seconds. Every good response refreshes the cache.
 * Bump VERSION only to force a clean cache (the old one is deleted on activate). */
const VERSION = "v1";
const CACHE = "mini-arcade-" + VERSION;
const EXTRA = ["./", "index.html", "manifest.webmanifest", "favicon.svg",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"];
const NET_TIMEOUT = 4000;

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const html = await (await fetch("index.html", {cache: "no-cache"})).text();
    const refs = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"#?]+)"/g)].map(m => m[1])
      .filter(u => !/^[a-z]+:/i.test(u));
    await cache.addAll([...new Set([...EXTRA, ...refs])]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for(const key of await caches.keys()) if(key.startsWith("mini-arcade-") && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if(req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req, {cache: "no-cache"}).then(res => {
      if(res.ok && res.type === "basic") cache.put(req, res.clone());
      return res;
    });
    try{
      return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error("slow")), NET_TIMEOUT))]);
    }catch(err){
      const hit = await cache.match(req, {ignoreSearch: true}) || (req.mode === "navigate" && await cache.match("index.html"));
      if(hit){ net.catch(() => {}); return hit; }
      return net;   // nothing cached: wait for the network after all (or fail like a normal request)
    }
  })());
});
