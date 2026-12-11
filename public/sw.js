// Marine OS service worker (phase 7, stage A: reading offline). After web.dev's offline cookbook:
// - Pages: network first. A copy of each staff page (/c/...) that loads is kept on this device and
//   shown when the connection is down, stamped with the time it was saved.
// - Built files (/_next/static, fonts, icons): network first too (the browser's own cache keeps them
//   fast), with the copy on this device used when the connection is down.
// - Nothing is ever sent or saved to the server from here: actions still need the connection.
// - The saved pages are deleted when the sign-in page is reached (sign-out or session ended).

const PAGES = "marineos-pages-v1";
const ASSETS = "marineos-assets-v2";
const MAX_PAGES = 80;

// The offline page's own picture, kept from the start.
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(ASSETS)
      .then((cache) => cache.add("/icons/icon-192.png"))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const keep = [PAGES, ASSETS];
      for (const name of await caches.keys()) if (!keep.includes(name)) await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener("message", (event) => {
  if (event.data === "clear-offline-data") event.waitUntil(caches.delete(PAGES));
});

const isStaffPage = (url) => url.origin === self.location.origin && url.pathname.startsWith("/c/") && !/\/(pdf|receipt|api)(\/|$)/.test(url.pathname);
// The customer app (D-090): its boats to rent stay readable offline (booking itself needs the connection).
const isAppPage = (url) => url.origin === self.location.origin && /^\/p\/(rent|start|[A-Za-z0-9_-]{20,}\/rent)$/.test(url.pathname);
const isAsset = (url) => url.origin === self.location.origin && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/fonts/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/logos/"));
// One saved copy per address (path and query: a filtered list is its own page).
const pageKey = (url) => url.origin + url.pathname + url.search;

/** Keep a copy of a page, with the time it was saved written into it. */
async function savePage(url, response) {
  if (!response.ok || response.redirected || !(response.headers.get("content-type") || "").includes("text/html")) return;
  const html = await response.text();
  const stamped = html.replace(/<head([^>]*)>/i, `<head$1><meta name="marine-saved-at" content="${new Date().toISOString()}">`);
  const cache = await caches.open(PAGES);
  await cache.put(pageKey(url), new Response(stamped, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
  const keys = await cache.keys();
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) await cache.delete(old);
  await saveFilesOf(html);
}

/** The scripts and styles a saved page needs, so it still works when it is opened offline. */
async function saveFilesOf(html) {
  const assets = await caches.open(ASSETS);
  // Every built file the page names: in its tags, and in the page data that loads more styles and code.
  const paths = new Set([...html.matchAll(/\/_next\/static\/[A-Za-z0-9_\-./~%]+\.(?:js|css|woff2)/g)].map((m) => m[0]));
  for (const path of paths) {
    if (await assets.match(path, { ignoreVary: true })) continue;
    try {
      const res = await fetch(path);
      if (res.ok) await assets.put(path, res);
    } catch {}
  }
}

async function offlinePage(url) {
  const cache = await caches.open(PAGES);
  const hit = await cache.match(pageKey(url));
  if (hit) return hit;
  const saved = (await cache.keys())
    .map((r) => new URL(r.url))
    .filter((u) => u.pathname.split("/")[2] === url.pathname.split("/")[2])
    .slice(-40)
    .reverse();
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const words = (p) => p.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  const label = (u) => esc(u.pathname.split("/").slice(3).map((p) => (/^c[a-z0-9]{20,}$/.test(p) ? "record" : words(decodeURIComponent(p)))).join(" / ") || "Home") + (u.search ? " (filtered)" : "");
  const list = saved.length
    ? `<p style="margin:0 0 8px;color:#5b6676">Pages saved on this device:</p><ul style="list-style:none;padding:0;margin:0 0 16px;text-align:left;max-height:50vh;overflow:auto">${saved
        .map((u) => `<li><a style="display:block;padding:8px 10px;border-radius:8px;color:#0b1f3a" href="${esc(u.pathname + u.search)}">${label(u)}</a></li>`)
        .join("")}</ul>`
    : `<p style="margin:0 0 16px;color:#5b6676">No page is saved on this device yet. Pages you open while online are kept for times like this.</p>`;
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${!url.pathname.startsWith("/p/") ? "Marine OS" : /\/rent(als)?(\/|$)/.test(url.pathname) ? "Boat rentals" : "My boat"} · offline</title>
<body style="margin:0;display:grid;place-items:center;min-height:100vh;font:15px system-ui,sans-serif;background:#f6f7f9;color:#0b1f3a">
<div style="text-align:center;padding:24px;max-width:28rem;width:100%"><img src="/icons/icon-192.png" width="64" height="64" alt="" style="border-radius:14px">
<h1 style="font-size:20px;margin:14px 0 6px">You're offline</h1><p style="margin:0 0 14px;color:#5b6676">This page wasn't saved on this device.</p>${list}
<button onclick="location.reload()" style="font:inherit;padding:10px 18px;border:0;border-radius:10px;background:#0b1f3a;color:#fff">Try again</button></div>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Built files: from the network, kept on the device for when it is down.
  if (isAsset(url)) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            event.waitUntil(caches.open(ASSETS).then((cache) => cache.put(request, copy)));
          }
          return res;
        })
        // Saved copies were fetched with other request headers: ignore Vary when looking them up.
        .catch(async () => (await caches.match(request, { ignoreVary: true })) ?? Response.error()),
    );
    return;
  }

  // Background saving of key lists (sent by the app with this header while online).
  if (request.headers.get("X-Marine-Warm") === "1" && isStaffPage(url)) {
    event.respondWith(
      fetch(request).then((res) => {
        event.waitUntil(savePage(url, res.clone()));
        return new Response(null, { status: 204 });
      }),
    );
    return;
  }

  if (request.mode !== "navigate") return;
  if (url.pathname === "/login") event.waitUntil(caches.delete(PAGES));
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (isStaffPage(url) || isAppPage(url)) event.waitUntil(savePage(url, res.clone()));
        return res;
      })
      .catch(() => offlinePage(url)),
  );
});

// Notifications of the customer app (D-091): show what the server sent, open the app on that page when tapped.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {}
  event.waitUntil(
    self.registration.showNotification(data.title || "My boat", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag,
      data: { url: data.url || "/p/start" },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/p/start", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const here = open.find((c) => new URL(c.url).pathname.startsWith("/p/"));
      if (here) {
        await here.focus();
        return here.navigate(url);
      }
      return self.clients.openWindow(url);
    })(),
  );
});
