/**
 * Offline attendance event queue — vanilla IndexedDB (no deps).
 *
 * Safe to import from "use client" modules. Every function guards
 * `window`/`indexedDB` access so this file can be imported on the
 * server (e.g. during SSR / build) without crashing.
 */

export type OfflineEventType = "check-in" | "check-out";

export interface OfflineEvent {
  id?: number;
  type: OfflineEventType;
  selfie: string;
  ts: number;
}

export interface SyncResult {
  synced: number;
  failed: number;
}

export interface EnqueueResult {
  id: number | undefined;
  /** True if the oldest queued event was dropped to make room. */
  dropped: boolean;
}

const DB_NAME = "gs3d_attendance";
const DB_VERSION = 1;
const STORE_NAME = "offline_events";

/** Maximum number of pending offline actions. Oldest dropped when full. */
const MAX_QUEUE_SIZE = 50;

/**
 * Returns true when running in a browser that supports IndexedDB.
 */
function isBrowser(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.indexedDB !== "undefined" &&
    typeof navigator !== "undefined"
  );
}

/**
 * True when the browser is currently online. Always false on the server.
 */
export function isOnline(): boolean {
  if (!isBrowser()) return false;
  return navigator.onLine;
}

/**
 * Opens (or creates) the IndexedDB database used by the queue.
 * Resolves with the IDBDatabase instance.
 */
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isBrowser()) {
      reject(new Error("IndexedDB is not available in this environment"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {
          keyPath: "id",
          autoIncrement: true,
        });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}

function txStore(
  db: IDBDatabase,
  mode: IDBTransactionMode
): IDBObjectStore {
  const tx = db.transaction(STORE_NAME, mode);
  return tx.objectStore(STORE_NAME);
}

function promisifyRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IDB request failed"));
  });
}

/**
 * Enqueue a single offline attendance event.
 * Caps the queue at MAX_QUEUE_SIZE — when full, the oldest event
 * (lowest id) is silently dropped to make room.
 *
 * Returns { id, dropped } so the caller can warn the user.
 */
export async function enqueueOfflineEvent(
  event: OfflineEvent
): Promise<EnqueueResult> {
  if (!isBrowser()) return { id: undefined, dropped: false };
  const db = await openDb();
  try {
    const store = txStore(db, "readwrite");

    // If at capacity, delete the oldest event (lowest auto-increment id)
    let dropped = false;
    const count = await promisifyRequest<number>(store.count());
    if (count >= MAX_QUEUE_SIZE) {
      const oldest = await promisifyRequest<OfflineEvent[]>(
        store.getAll()
      );
      const minId = Math.min(...oldest.map((e) => e.id ?? Infinity));
      if (minId !== Infinity) {
        store.delete(minId);
        dropped = true;
      }
    }

    const key = await promisifyRequest(store.add(event));
    return { id: typeof key === "number" ? key : undefined, dropped };
  } finally {
    db.close();
  }
}

/**
 * Read all queued offline events (oldest first).
 */
export async function getOfflineEvents(): Promise<OfflineEvent[]> {
  if (!isBrowser()) return [];
  const db = await openDb();
  try {
    const store = txStore(db, "readonly");
    const all = await promisifyRequest<OfflineEvent[]>(store.getAll());
    // Sort by auto-increment id (insertion order) ascending.
    return all
      .slice()
      .sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  } finally {
    db.close();
  }
}

/**
 * Remove a single queued event by id.
 */
export async function removeOfflineEvent(id: number): Promise<void> {
  if (!isBrowser()) return;
  const db = await openDb();
  try {
    const store = txStore(db, "readwrite");
    await promisifyRequest(store.delete(id));
  } finally {
    db.close();
  }
}

/**
 * Remove all queued events.
 */
export async function clearOfflineEvents(): Promise<void> {
  if (!isBrowser()) return;
  const db = await openDb();
  try {
    const store = txStore(db, "readwrite");
    await promisifyRequest(store.clear());
  } finally {
    db.close();
  }
}

/**
 * Count of queued events (handy for UI badges). Returns 0 off-browser.
 */
export async function countOfflineEvents(): Promise<number> {
  if (!isBrowser()) return 0;
  const db = await openDb();
  try {
    const store = txStore(db, "readonly");
    return await promisifyRequest<number>(store.count());
  } finally {
    db.close();
  }
}

/**
 * Attempt to sync all queued events to the backend.
 *
 * For each queued event, POSTs to `/api/attendance/check-in` or
 * `/api/attendance/check-out` with JSON body `{selfie}` and
 * same-origin credentials. On a 2xx response the event is removed
 * from the queue; on any failure it is kept for a later retry.
 *
 * Returns counts: { synced, failed }.
 */
export async function syncOfflineEvents(): Promise<SyncResult> {
  if (!isBrowser()) {
    return { synced: 0, failed: 0 };
  }
  if (!navigator.onLine) {
    return { synced: 0, failed: 0 };
  }

  const events = await getOfflineEvents();
  if (events.length === 0) {
    return { synced: 0, failed: 0 };
  }

  let synced = 0;
  let failed = 0;

  for (const ev of events) {
    const endpoint =
      ev.type === "check-out"
        ? "/api/attendance/check-out"
        : "/api/attendance/check-in";

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ selfie: ev.selfie }),
      });

      if (res.ok) {
        if (typeof ev.id === "number") {
          await removeOfflineEvent(ev.id);
        }
        synced++;
      } else {
        failed++;
      }
    } catch (_err) {
      // Network error or JSON failure — keep in queue, try again later.
      failed++;
    }
  }

  return { synced, failed };
}
