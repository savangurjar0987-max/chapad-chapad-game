self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", ev => ev.waitUntil(self.clients.claim()));
self.addEventListener("fetch", ev => {
  // Always hit network directly (especially gate.json) so the kill switch works immediately
  ev.respondWith(fetch(ev.request));
});
