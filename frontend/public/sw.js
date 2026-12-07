const CACHE = "crop-advisor-shell-v2";
const SYNC_TAG = "crop-advisor-feedback";
const SHELL = ["/", "/index.html", "/manifest.webmanifest"];
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("crop-advisor-shell-") && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (
    /^\/(api|recommend|outlook|forecast|voice|soil-card|feedback|fields|crops|languages|stats|health|ready)(\/|$)/.test(
      url.pathname,
    )
  )
    return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match("/index.html")) || Response.error()),
    );
  } else if (["script", "style", "font", "image", "manifest"].includes(request.destination)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok && !response.headers.get("content-type")?.includes("text/html")) {
              const copy = response.clone();
              event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
            }
            return response;
          }),
      ),
    );
  }
});
function openQueue() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("crop-advisor-offline", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("records", { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error("Offline storage blocked"));
  });
}
async function queueOperation(mode, fn) {
  const db = await openQueue();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("records", mode);
    const r = fn(tx.objectStore("records"));
    tx.oncomplete = () => {
      db.close();
      resolve(r.result);
    };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(tx.error || r.error);
    };
  });
}
let flushing;
function flushFeedback() {
  if (flushing) return flushing;
  const run = async () => {
    let failed = false;
    for (const record of await queueOperation("readonly", (s) => s.getAll())) {
      if (record.status !== "pending") continue;
      if (!(await queueOperation("readonly", (s) => s.get(record.id)))) continue;
      try {
        const response = await fetch(record.endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(record.payload),
          signal: AbortSignal.timeout(30000),
        });
        if (!response.ok || (await response.json()).saved !== true) {
          failed = true;
          continue;
        }
        await queueOperation("readwrite", (s) => s.delete(record.id));
      } catch {
        failed = true;
      }
    }
    if (failed) throw new Error("Feedback remains queued");
  };
  flushing = (self.navigator.locks ? self.navigator.locks.request(SYNC_TAG, run) : run()).finally(
    () => {
      flushing = undefined;
    },
  );
  return flushing;
}
self.addEventListener("sync", (event) => {
  if (event.tag === SYNC_TAG) event.waitUntil(flushFeedback());
});
