import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import {
  queueFeedback,
  queueFieldSync,
  saveFieldLocally,
  listOfflineRecords,
  clearOfflineData,
  flushOfflineQueue,
  startOfflineQueue,
} from "./offlineQueue";

// Asynchronous transaction mock commits writes only at transaction completion.
function mockIDB() {
  let data = new Map<string, unknown>();
  let abort = false;
  return {
    failNextCommit() {
      abort = true;
    },
    open() {
      const r: any = {};
      queueMicrotask(() => {
        r.result = {
          close() {},
          createObjectStore() {},
          transaction(_name: string, mode: string) {
            const pending = new Map(data);
            const tx: any = {};
            let active = 0;
            const request = (fn: () => unknown) => {
              active++;
              const result: any = {};
              queueMicrotask(() => {
                result.result = structuredClone(fn());
                result.onsuccess?.();
                if (--active === 0)
                  queueMicrotask(() => {
                    if (abort) {
                      abort = false;
                      tx.error = new Error("Quota exceeded");
                      tx.onabort?.();
                    } else {
                      if (mode === "readwrite") data = pending;
                      tx.oncomplete?.();
                    }
                  });
              });
              return result;
            };
            tx.objectStore = () => ({
              get: (id: string) => request(() => pending.get(id)),
              getAll: () => request(() => [...pending.values()]),
              add: (value: any) =>
                request(() => {
                  pending.set(value.id, value);
                  return value.id;
                }),
              delete: (id: string) =>
                request(() => {
                  pending.delete(id);
                }),
              clear: () =>
                request(() => {
                  pending.clear();
                }),
            });
            return tx;
          },
        };
        r.onsuccess?.();
      });
      return r;
    },
  };
}
const payload = { anon_id: "anon", crop_id: "rice", outcome: "okay" as const };
let idb: ReturnType<typeof mockIDB>;
let fetcher: ReturnType<typeof vi.fn>;
let online: EventTarget;
beforeEach(() => {
  idb = mockIDB();
  fetcher = vi.fn().mockImplementation(async () => Response.json({ saved: true }));
  online = new EventTarget();
  vi.stubGlobal("indexedDB", idb);
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("fetch", fetcher);
  vi.stubGlobal("window", online);
});
afterEach(() => vi.unstubAllGlobals());
it("persists actual local-only fields and never sends them", async () => {
  const field = { name: "North", soil: "clay", area: 3 };
  await saveFieldLocally(field, "field");
  expect(await listOfflineRecords()).toEqual([
    expect.objectContaining({ payload: field, status: "local-only" }),
  ]);
  expect(await flushOfflineQueue()).toEqual({ sent: 0, retained: 0 });
  expect(fetcher).not.toHaveBeenCalled();
});
it("deduplicates retry IDs and sends only backend feedback properties", async () => {
  await queueFeedback(payload, "retry");
  await queueFeedback({ ...payload, outcome: "bad" }, "retry");
  expect(await listOfflineRecords()).toHaveLength(1);
  expect(await flushOfflineQueue()).toEqual({ sent: 1, retained: 0 });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual(payload);
  expect(fetcher.mock.calls[0][0]).toMatch(/\/feedback$/);
});
it.each(["network", "http", "html", "unsaved"])(
  "retains %s failures for retry",
  async (failure) => {
    await queueFeedback(payload, "retry");
    if (failure === "network") fetcher.mockRejectedValueOnce(new Error("Offline"));
    else
      fetcher.mockResolvedValueOnce(
        failure === "http"
          ? new Response("error", { status: 503 })
          : failure === "html"
            ? new Response("<html>shell</html>")
            : Response.json({ saved: false }),
      );
    expect(await flushOfflineQueue()).toEqual({ sent: 0, retained: 1 });
    expect(await flushOfflineQueue()).toEqual({ sent: 1, retained: 0 });
  },
);
it("rejects a failed transaction without claiming persistence", async () => {
  idb.failNextCommit();
  await expect(queueFeedback(payload, "quota")).rejects.toThrow("Quota exceeded");
  expect(await listOfflineRecords()).toEqual([]);
});
it("coalesces concurrent flush calls", async () => {
  await queueFeedback(payload, "one");
  const first = flushOfflineQueue();
  expect(flushOfflineQueue()).toBe(first);
  await first;
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it("flushes on reconnect without Background Sync and removes the listener", async () => {
  vi.stubGlobal("navigator", { onLine: false });
  await queueFeedback(payload, "online");
  const stop = startOfflineQueue();
  await vi.waitFor(async () => expect(await listOfflineRecords()).toHaveLength(1));
  vi.stubGlobal("navigator", { onLine: true });
  online.dispatchEvent(new Event("online"));
  await vi.waitFor(async () => expect(await listOfflineRecords()).toHaveLength(0));
  expect(fetcher).toHaveBeenCalledTimes(1);
  stop();
  await queueFeedback(payload, "stopped");
  online.dispatchEvent(new Event("online"));
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it("registers sync and tolerates registration failure", async () => {
  const register = vi.fn().mockRejectedValueOnce(new Error("Denied")).mockResolvedValue(undefined);
  vi.stubGlobal("navigator", {
    onLine: true,
    serviceWorker: { getRegistration: async () => ({ sync: { register } }) },
  });
  await queueFeedback(payload, "bg1");
  await queueFeedback(payload, "bg2");
  expect(register).toHaveBeenCalledWith("crop-advisor-feedback");
  expect(await listOfflineRecords()).toHaveLength(2);
});
it("clears pending feedback and local fields", async () => {
  await queueFeedback(payload, "f");
  await saveFieldLocally({ soil: "red" }, "s");
  await clearOfflineData();
  await flushOfflineQueue();
  expect(await listOfflineRecords()).toEqual([]);
  expect(fetcher).not.toHaveBeenCalled();
});
function worker() {
  const listeners: Record<string, (event: any) => void> = {};
  const match = vi.fn().mockResolvedValue(new Response("<html>shell</html>"));
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: {
      addEventListener: (name: string, fn: (event: any) => void) => {
        listeners[name] = fn;
      },
      location: { origin: "https://crop.test" },
      navigator: {},
    },
    indexedDB: idb,
    fetch: fetcher,
    Response,
    URL,
    AbortSignal,
    caches: { match },
  });
  return { listeners, match };
}
it("never substitutes HTML for API requests, even API navigations", () => {
  const { listeners, match } = worker();
  for (const path of [
    "/feedback",
    "/voice/speak",
    "/recommend",
    "/api/anything",
    "/outlook",
    "/fields/sync",
  ]) {
    const respondWith = vi.fn();
    listeners.fetch({
      request: { method: "GET", mode: "navigate", url: `https://crop.test${path}` },
      respondWith,
    });
    expect(respondWith).not.toHaveBeenCalled();
  }
  expect(match).not.toHaveBeenCalled();
});
it("worker retains failed feedback and retries without transmitting fields", async () => {
  await queueFeedback(payload, "wf");
  await saveFieldLocally({ soil: "clay" }, "ws");
  const { listeners } = worker();
  let work!: Promise<void>;
  fetcher.mockRejectedValueOnce(new Error("Offline"));
  const event = {
    tag: "crop-advisor-feedback",
    waitUntil: (p: Promise<void>) => {
      work = p;
    },
  };
  listeners.sync(event);
  await expect(work).rejects.toThrow("Feedback remains queued");
  expect(await listOfflineRecords()).toHaveLength(2);
  listeners.sync(event);
  await work;
  expect(await listOfflineRecords()).toEqual([
    expect.objectContaining({ kind: "field", status: "local-only" }),
  ]);
});

it("queues only whitelisted field metadata and retains 404 until endpoint is ready", async () => {
  const metadata = {
    anon_id: "anon",
    field_id: "field",
    soil: "clay",
    crop_id: "rice",
    fit: "Good fit",
    saved_at: "2026-12-07T00:00:00Z",
  };
  await queueFieldSync(
    { ...metadata, name: "Private", latitude: 12 } as typeof metadata,
    "sync-field",
  );
  expect((await listOfflineRecords())[0].payload).toEqual(metadata);
  fetcher.mockResolvedValueOnce(new Response("Missing", { status: 404 }));
  expect(await flushOfflineQueue()).toEqual({ sent: 0, retained: 1 });
  expect(await flushOfflineQueue()).toEqual({ sent: 1, retained: 0 });
  expect(fetcher.mock.calls[0][0]).toMatch(/\/fields\/sync$/);
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual(metadata);
});
