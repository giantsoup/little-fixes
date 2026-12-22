const root = self.registration.scope;
const prefix = "little-fixes:" + root;
const pointer = root + "__offline_state__";
const index = root + "index.html";

self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);

async function lookup(version, url) {
  if (!version) return;
  const core = await caches.match(url, { cacheName: prefix + version });
  if (core) return core;
  const options = { cacheName: prefix + "detailed:" + version };
  if (await caches.match(root + "detailed.json", options))
    return caches.match(url, options);
}

// Switch only at a launch boundary. Older open tabs may still need hashed chunks.
async function serve(request, url) {
  const meta = await caches.open(prefix + "meta");
  const state = await (await meta.match(pointer))?.json();
  if (!state?.active) return;
  const launch = [
    index,
    root,
    root + "rain.html",
    root + "start.html",
    root + "resistor.html",
  ].includes(url);
  if (launch && request.mode === "navigate" && state.pending) {
    const page = await lookup(state.pending, index);
    if (page) {
      const next = { active: state.pending, previous: state.active };
      await meta.put(pointer, Response.json(next));
      return page;
    }
  }
  const hit = await lookup(state.active, launch ? index : url);
  if (request.headers.has("X-Little-Fixes-Probe")) {
    if (!hit) return Response.error();
    return new Response(hit.body, {
      headers: { "X-Little-Fixes-Version": state.active },
    });
  }
  if (hit) return hit;
  if (
    !launch &&
    (url.startsWith(root + "assets/") || url.startsWith(root + "detailed/"))
  )
    return lookup(state.previous, url);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    !request.url.startsWith(root) ||
    request.headers.has("X-Little-Fixes-Download")
  )
    return;
  const url = request.url.split("?")[0];
  if (url === root + "offline.json") return;
  event.respondWith(
    serve(request, url)
      .catch(() => undefined)
      .then((hit) => hit || fetch(request)),
  );
});
