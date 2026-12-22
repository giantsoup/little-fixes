type Status = (message: string, ready: boolean, busy: boolean) => void;
type Asset = { path: string; size: number; hash: string };
type Release = { build: string; version: string; files: Asset[] };
type State = { active?: string; pending?: string; previous?: string };

const root = new URL(import.meta.env.BASE_URL, location.origin).href;
const prefix = "little-fixes:" + root;
const pointer = root + "__offline_state__";
const inventory = root + "offline.json";
const artwork = root + "detailed.json";
const packPrefix = prefix + "detailed:";
const pack = (version: string) => caches.open(packPrefix + version);
const meta = () => caches.open(prefix + "meta");
const store = (version: string) => caches.open(prefix + version);
const size = (bytes: number) =>
  bytes >= 1000000
    ? (bytes / 1000000).toFixed(1) + " MB"
    : Math.ceil(bytes / 1000) + " KB";
const total = (files: Asset[]) =>
  files.reduce((sum, file) => sum + file.size, 0);
let status: Status = () => {};
let ready = false;
let busy = false;
export const build = document.querySelector<HTMLMetaElement>(
  'meta[name="lf-build"]',
)?.content;
type UpdateStatus = (message: string, target?: string) => void;
let updateStatus: UpdateStatus = () => {};

async function readState(): Promise<State> {
  return (await (await meta()).match(pointer))?.json() ?? {};
}

async function hash(data: ArrayBuffer) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

async function parse(response?: Response, expected?: string): Promise<Release> {
  if (!response?.ok) throw Error("Missing offline.json.");
  const release: Release = await response.json();
  if (
    !Array.isArray(release.files) ||
    !release.files.some((file) => file.path === "index.html") ||
    (expected && expected !== release.version) ||
    release.version !==
      (await hash(
        new TextEncoder().encode(JSON.stringify(release.files)).buffer,
      ))
  ) {
    throw Error("Invalid offline.json.");
  }
  return release;
}

async function valid(response: Response | undefined, file: Asset) {
  if (!response?.ok) return false;
  const data = await response.arrayBuffer();
  return data.byteLength === file.size && (await hash(data)) === file.hash;
}

async function missing(cache: Cache, files: Asset[], checking = false) {
  const needed: Asset[] = [];
  let count = 0;
  for (const file of files) {
    if (checking)
      status(`Checking file ${++count} of ${files.length}…`, ready, true);
    if (!(await valid(await cache.match(root + file.path), file)))
      needed.push(file);
  }
  return needed;
}

async function verify(version: string, active: boolean) {
  const cache = await store(version);
  const release = await parse(await cache.match(inventory), version);
  const needed = await missing(cache, release.files, true);
  if (needed.length)
    throw Error(
      `Missing or damaged ${needed[0].path} (${size(total(needed))} to repair).`,
    );
  if (active) {
    if (!navigator.serviceWorker.controller)
      throw Error("Reopen Little Fixes online to enable offline launch.");
    const probe = await fetch(root, {
      headers: { "X-Little-Fixes-Probe": "1" },
      cache: "no-store",
    });
    if (
      probe.headers.get("X-Little-Fixes-Version") !== version ||
      !(await valid(
        probe,
        release.files.find((file) => file.path === "index.html")!,
      ))
    ) {
      throw Error("Could not open index.html from storage.");
    }
    ready = true;
  }
}

async function latest() {
  return parse(
    await fetch(inventory + "?check=" + Date.now(), {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    }),
  );
}

async function check() {
  ready = false;
  const { active, pending } = await readState();
  if (active) {
    await verify(active, true);
    if (pending) await verify(pending, false);
  }
  return checkRelease();
}

function reportBuild(id: string) {
  if (build === id) updateStatus("Up to date");
  else updateStatus("Update ready", id);
}

async function checkRelease() {
  const { active, pending } = await readState();
  updateStatus("Checking for updates…");
  const release = await latest().catch(() => undefined);
  if (!release || !/^[a-f0-9]{12}$/.test(release.build)) {
    if (pending) {
      const staged = await parse(
        await (await store(pending)).match(inventory),
        pending,
      );
      if (staged.build && staged.build !== build) reportBuild(staged.build);
      else updateStatus("Offline");
      return "Ready offline. Reopen to use the downloaded update.";
    }
    updateStatus(navigator.onLine ? "Couldn’t check for updates" : "Offline");
    return active
      ? "Ready offline."
      : "Connect to Wi-Fi and download the game for offline play.";
  }
  if (active && release.version !== active) {
    // Even a fresh network entry can be sharing storage with an older offline install.
    updateStatus("Updating offline files…");
    if (pending !== release.version) await download(release);
    reportBuild(release.build);
    return "Ready offline. Reopen to use the downloaded update.";
  }
  reportBuild(release.build);
  if (active) return "Ready offline.";
  const needed = (await caches.has(prefix + release.version))
    ? await missing(await store(release.version), release.files)
    : release.files;
  const remaining = size(total(needed));
  if (needed.length < release.files.length)
    return `Resume download (${remaining} remaining).`;
  return `Download ${remaining} for offline play.`;
}

async function control() {
  if (navigator.serviceWorker.controller?.scriptURL === root + "sw.js") return;
  await navigator.serviceWorker.register(root + "sw.js", {
    scope: root,
    updateViaCache: "none",
  });
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      navigator.serviceWorker.removeEventListener("controllerchange", changed);
      reject(Error("Reopen Little Fixes to finish setup."));
    }, 12000);
    function changed() {
      if (navigator.serviceWorker.controller?.scriptURL !== root + "sw.js")
        return;
      clearTimeout(timer);
      navigator.serviceWorker.removeEventListener("controllerchange", changed);
      resolve();
    }
    navigator.serviceWorker.addEventListener("controllerchange", changed);
    changed();
  });
}

async function saveFiles(
  cache: Cache,
  files: Asset[],
  progress: (message: string) => void,
  previous?: Cache,
) {
  const needed = await missing(cache, files);
  let left = total(needed);
  const bytes = total(files);
  for (const file of needed) {
    progress(
      `Downloading ${Math.floor((100 * (bytes - left)) / bytes)}% · ${size(left)} left`,
    );
    const url = root + file.path;
    try {
      const existing = await previous?.match(url);
      if (existing && (await valid(existing.clone(), file))) {
        await cache.put(url, existing);
        left -= file.size;
        continue;
      }
      const response = await fetch(url + "?v=" + file.hash.slice(0, 16), {
        headers: { "X-Little-Fixes-Download": "1" },
        cache: "no-store",
        signal: AbortSignal.timeout(60000),
      });
      if (!(await valid(response.clone(), file)))
        throw Error("File did not match this release.");
      await cache.put(url, response);
    } catch (error) {
      throw Error(`Could not save ${file.path}. ${reason(error)}`);
    }
    left -= file.size;
  }
}

async function installed(version: string) {
  return !!(await caches.match(artwork, { cacheName: packPrefix + version }));
}

async function detailedFiles(version: string): Promise<Asset[]> {
  const cache = await store(version);
  const release = await parse(await cache.match(inventory), version);
  const file = release.files.find((file) => file.path === "detailed.json");
  if (!file) return [];
  const manifest = await cache.match(artwork);
  if (!manifest || !(await valid(manifest.clone(), file)))
    throw Error("Download the game again to repair detailed.json.");
  return manifest.json();
}

async function savePack(
  version: string,
  progress: (message: string) => void,
  previous?: Cache,
) {
  const files = await detailedFiles(version);
  if (!files.length)
    throw Error("Detailed artwork is unavailable for this release.");
  const cache = await pack(version);
  await saveFiles(cache, files, progress, previous);
  const needed = await missing(cache, files);
  if (needed.length) throw Error("Could not verify " + needed[0].path);
  // Publish only a fully verified pack. Interrupted downloads remain resumable.
  await cache.put(artwork, Response.json(files));
}

export async function detailedStatus(): Promise<{
  bytes: number;
  ready: boolean;
}> {
  const { active } = window.caches ? await readState() : {};
  if (!active) {
    const response = await fetch(artwork + "?v=" + build, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw Error("Detailed artwork inventory unavailable.");
    return { bytes: total(await response.json()), ready: false };
  }
  const files = await detailedFiles(active);
  return {
    bytes: total(files),
    ready:
      !!files.length &&
      (await installed(active)) &&
      !(await missing(await pack(active), files)).length,
  };
}

async function managePack(action: () => Promise<void>) {
  if (busy) throw Error("Wait for the offline check or download to finish.");
  busy = true;
  try {
    await action();
  } finally {
    busy = false;
  }
}

export function downloadDetailed(
  progress: (message: string) => void = () => {},
): Promise<void> {
  return managePack(async () => {
    const { active, pending } = await readState();
    if (!active) throw Error("Download the game for offline play first.");
    await control();
    if (pending) await savePack(pending, progress);
    await savePack(active, progress);
  });
}

export function removeDetailed(): Promise<void> {
  return managePack(async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(packPrefix)) await caches.delete(name);
    }
  });
}

async function download(release: Release) {
  void navigator.storage?.persist?.().catch(() => false);
  await control();
  const state = await readState();
  const previous =
    state.active && state.active !== release.version ? state.active : undefined;
  const cache = await store(release.version);
  await cache.put(inventory, Response.json(release));
  await saveFiles(
    cache,
    release.files,
    (message) => status(message, ready, true),
    previous ? await store(previous) : undefined,
  );
  await verify(release.version, false);
  if (previous && (await installed(previous))) {
    await savePack(
      release.version,
      (message) => status("Detailed artwork · " + message, ready, true),
      await pack(previous),
    );
  }
  const next: State = previous
    ? { ...state, pending: release.version }
    : { active: release.version, previous: state.previous };
  await (await meta()).put(pointer, Response.json(next));
  await verify(next.active!, true);
  const retain = new Set([next.active, next.previous, next.pending]);
  for (const name of await caches.keys()) {
    const version = name.slice(
      name.startsWith(packPrefix) ? packPrefix.length : prefix.length,
    );
    if (
      name.startsWith(prefix) &&
      /^[a-f0-9]{64}$/.test(version) &&
      !retain.has(version)
    ) {
      await caches.delete(name);
    }
  }
  return previous
    ? "Ready offline. Reopen to use the downloaded update."
    : "Ready offline.";
}

function reason(error: unknown) {
  if (error instanceof Error && error.name === "QuotaExceededError")
    return "Free up some storage.";
  return error instanceof Error
    ? error.message
    : "Check your connection and storage.";
}

async function run(action: () => Promise<string>) {
  if (busy) return;
  if (!("serviceWorker" in navigator) || !window.caches || !crypto.subtle) {
    updateStatus("Update checks unavailable");
    status(
      "Open the secure game link in Safari to download for offline play.",
      false,
      false,
    );
    return;
  }

  busy = true;
  status("Checking offline files…", ready, true);
  let message: string;
  try {
    message = await action();
  } catch (error) {
    updateStatus("Check failed · Try again");
    message =
      (ready ? "Ready offline. " : "") +
      reason(error) +
      " Retry the download when online.";
  }
  busy = false;
  status(message, ready, false);
}

export function initOffline(onStatus: Status, onUpdate: UpdateStatus): void {
  status = onStatus;
  updateStatus = onUpdate;
  void checkOffline();
  let lastCheck = Date.now();
  function resume() {
    if (document.hidden || busy) return;
    lastCheck = Date.now();
    void checkUpdates();
  }
  window.addEventListener("online", resume);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) resume();
  });
  document.addEventListener("visibilitychange", () => {
    if (Date.now() - lastCheck > 60000) resume();
  });
}

export function checkUpdates(): Promise<void> {
  return run(checkRelease);
}

export function downloadOffline(): Promise<void> {
  return run(async () => {
    const release = await latest();
    const message = await download(release);
    reportBuild(release.build);
    return message;
  });
}

export function checkOffline(): Promise<void> {
  return run(check);
}

export function removeOffline(): Promise<void> {
  return run(async () => {
    ready = false;
    await (await meta()).delete(pointer);
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix)) await caches.delete(name);
    }
    return "Offline files removed. Your saved workshop is still here.";
  });
}
