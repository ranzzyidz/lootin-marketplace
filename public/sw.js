// Keep only public, versioned assets and the generic shell. Never cache auth or API traffic.
const id = "lootin-shell-2-1";
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(id)
      .then((c) =>
        c.addAll([
          "/",
          "/hero.svg",
          "/logo.svg",
          "/app.webmanifest",
          "/icon-192.png",
        ]),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("lootin-shell-") && k !== id)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (
    u.origin !== location.origin ||
    r.method !== "GET" ||
    u.pathname.startsWith("/__/") ||
    u.pathname.includes("firebase-config")
  )
    return;
  if (r.mode === "navigate")
    event.respondWith(
      fetch(r)
        .then(async (res) => {
          if (res.ok && res.headers.get("Content-Type")?.includes("text/html"))
            await (await caches.open(id)).put("/", res.clone());
          return res;
        })
        .catch(() => caches.match("/")),
    );
  else if (
    u.pathname.startsWith("/assets/") ||
    [
      "/hero.svg",
      "/logo.svg",
      "/app.webmanifest",
      "/icon-192.png",
      "/icon-512.png",
    ].includes(u.pathname)
  ) {
    event.respondWith(
      caches.match(r).then(
        (response) =>
          response ||
          fetch(r).then(async (res) => {
            if (res.ok) await (await caches.open(id)).put(r, res.clone());
            return res;
          }),
      ),
    );
  }
});
