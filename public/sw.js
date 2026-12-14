// Service worker: gør appen installerbar, viser push-påmindelser og viser Oversigt/Program offline.
const CACHE = "koldplus-v1";
// Sider med brugerens egne data. Slettes, når brugeren logger ud (eller ender på /login).
const PAGES = "koldplus-pages-v1";
const OFFLINE_PATHS = ["/", "/program"];

const clearPages = () => caches.delete(PAGES);

const OFFLINE_HTML =
  '<!doctype html><html lang="da"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Offline · KOLD+</title>' +
  '<body style="font-family:-apple-system,system-ui,sans-serif;background:#F3F6F8;display:grid;place-items:center;min-height:100vh;margin:0;color:#1E2A31">' +
  '<div style="text-align:center;padding:24px;max-width:360px"><h1 style="margin:0 0 8px">Ingen forbindelse</h1>' +
  '<p style="color:#5b6670">Denne side er ikke gemt til offline brug. Oversigten og programmet kan ses uden net, hvis du har åbnet dem før på denne enhed.</p>' +
  '<p><a href="/" style="color:#1E2A31;font-weight:600">Oversigt</a> · <a href="/program" style="color:#1E2A31;font-weight:600">Program</a></p></div>';

self.addEventListener("message", (e) => {
  if (e.data === "clear-pages") e.waitUntil(clearPages());
});

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== PAGES).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/pwa/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    })));
    return;
  }
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        const final = new URL(res.url || req.url);
        if (final.pathname.startsWith("/login")) {
          // Logget ud, udløbet eller slettet: ingen gemte data må blive liggende.
          e.waitUntil(clearPages());
        } else if (res.ok && !res.redirected && OFFLINE_PATHS.includes(url.pathname) && (res.headers.get("content-type") || "").includes("text/html")) {
          const copy = res.clone();
          e.waitUntil(caches.open(PAGES).then((c) => c.put(url.pathname + url.search, copy)));
        }
        return res;
      } catch {
        const c = await caches.open(PAGES);
        const hit = (await c.match(url.pathname + url.search, { ignoreVary: true })) || (OFFLINE_PATHS.includes(url.pathname) && (await c.match(url.pathname, { ignoreVary: true })));
        if (!hit) return new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } });
        // Markér siden som gemt udgave, så appen kan vise offline-bjælken med tidspunktet.
        const saved = hit.headers.get("date") || "";
        const html = (await hit.text()).replace("<head>", `<head><meta name="kold-offline" content="${saved}">`);
        return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
    })());
  }
});

self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = { title: "KOLD+", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(data.title || "KOLD+", {
    body: data.body || "",
    icon: "/pwa/192.png",
    badge: "/pwa/192.png",
    tag: data.tag,
    data: { url: data.url || "/" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || "/", self.location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if (new URL(c.url).origin === self.location.origin && "focus" in c) {
        await c.focus();
        if ("navigate" in c) return c.navigate(target);
        return;
      }
    }
    return self.clients.openWindow(target);
  })());
});
