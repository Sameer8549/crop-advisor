export type FeedbackPayload = {
  anon_id: string;
  crop_id: string;
  outcome: "great" | "okay" | "bad";
  district?: string;
};
export type FieldSyncPayload = {
  anon_id: string;
  field_id: string;
  soil: string;
  crop_id: string;
  fit: string;
  saved_at: string;
};
export type OfflineRecord = {
  id: string;
  kind: "feedback" | "field" | "field-sync";
  payload: FeedbackPayload | FieldSyncPayload | Record<string, unknown>;
  status: "pending" | "local-only";
  endpoint?: string;
  createdAt: number;
};
export const SYNC_TAG = "crop-advisor-feedback";
async function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("crop-advisor-offline", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("records", { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error("Offline storage blocked"));
  });
}
async function operation<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("records", mode);
    const r = fn(tx.objectStore("records"));
    tx.oncomplete = () => {
      db.close();
      resolve(r.result);
    };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(tx.error || r.error || new Error("Offline storage failed"));
    };
  });
}
/** Reuse the returned ID for retries of the same action. Existing IDs are immutable. */
async function insert(record: OfflineRecord): Promise<OfflineRecord> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("records", "readwrite");
    const store = tx.objectStore("records");
    const get = store.get(record.id);
    let result = record;
    get.onsuccess = () => {
      if (get.result) result = get.result;
      else store.add(record);
    };
    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(tx.error || new Error("Offline storage failed"));
    };
  });
}
export function listOfflineRecords(): Promise<OfflineRecord[]> {
  return operation("readonly", (s) => s.getAll());
}
export async function clearOfflineData(): Promise<void> {
  await operation("readwrite", (s) => s.clear());
}
export async function removeOfflineRecord(id: string): Promise<void> {
  await operation("readwrite", (s) => s.delete(id));
}
export async function queueFeedback(
  payload: FeedbackPayload,
  id: string = crypto.randomUUID(),
): Promise<OfflineRecord> {
  const record = await insert({
    id,
    kind: "feedback",
    payload,
    status: "pending",
    endpoint: `${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}/feedback`,
    createdAt: Date.now(),
  });
  await requestBackgroundSync();
  return record;
}
/** Actual field data is local-only until a backend endpoint exists. */
export function saveFieldLocally(
  payload: Record<string, unknown>,
  id: string = crypto.randomUUID(),
): Promise<OfflineRecord> {
  return insert({ id, kind: "field", payload, status: "local-only", createdAt: Date.now() });
}
export async function requestBackgroundSync(): Promise<boolean> {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    const sync = (
      registration as
        | (ServiceWorkerRegistration & { sync?: { register(tag: string): Promise<void> } })
        | undefined
    )?.sync;
    if (!sync) return false;
    await sync.register(SYNC_TAG);
    return true;
  } catch {
    return false;
  }
}
let flushing: Promise<{ sent: number; retained: number }> | undefined;
export function flushOfflineQueue(): Promise<{ sent: number; retained: number }> {
  if (flushing) return flushing;
  const run = async () => {
    let sent = 0;
    for (const record of await listOfflineRecords()) {
      if (record.status !== "pending") continue;
      if (navigator.onLine === false) break;
      if (!(await listOfflineRecords()).some((r) => r.id === record.id)) continue;
      try {
        const response = await fetch(record.endpoint!, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(record.payload),
          signal: AbortSignal.timeout(30000),
        });
        if (!response.ok || (await response.json()).saved !== true) continue;
        await removeOfflineRecord(record.id);
        sent++;
      } catch {
        /* Failed or unacknowledged sends stay durable. */
      }
    }
    return {
      sent,
      retained: (await listOfflineRecords()).filter((r) => r.status === "pending").length,
    };
  };
  // shortcut: browsers without Web Locks serialize only within each context.
  const execute = async () => {
    if (navigator.locks) return await navigator.locks.request(SYNC_TAG, run);
    return await run();
  };
  const pending = execute().finally(() => {
    flushing = undefined;
  });
  flushing = pending;
  return pending;
}
/** Call once on startup; use the returned function to remove the online listener. */
export function startOfflineQueue(): () => void {
  const flush = () => {
    if (navigator.onLine === false) return;
    void flushOfflineQueue()
      .then((result) => {
        if (result.retained) void requestBackgroundSync();
      })
      .catch(() => {});
  };
  window.addEventListener("online", flush);
  flush();
  return () => window.removeEventListener("online", flush);
}

/** Only anonymous metadata is persisted for remote field sync; extra properties are discarded. */
export async function queueFieldSync(
  payload: FieldSyncPayload,
  id: string = crypto.randomUUID(),
): Promise<OfflineRecord> {
  const { anon_id, field_id, soil, crop_id, fit, saved_at } = payload;
  const record = await insert({
    id,
    kind: "field-sync",
    payload: { anon_id, field_id, soil, crop_id, fit, saved_at },
    status: "pending",
    endpoint: `${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}/fields/sync`,
    createdAt: Date.now(),
  });
  await requestBackgroundSync();
  return record;
}
