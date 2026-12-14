// Automatic on-device backups in IndexedDB (separate from localStorage, and
// with far more room). One snapshot per day, newest 7 kept, plus an
// "emergency" copy written whenever a normal save fails.
const DB_NAME = 'aifarms_backups';
const STORE = 'snapshots';
const KEEP_DAILY = 7;

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function tx(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    const out = fn(store);
    t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export async function saveSnapshot(profileId, data, kind = 'daily') {
  const db = await openDb();
  const date = new Date().toISOString().slice(0, 10);
  const id = kind === 'emergency' ? `${profileId}:emergency` : `${profileId}:${date}`;
  const rec = { id, profileId, kind, date, savedAt: new Date().toISOString(), data };
  await tx(db, 'readwrite', (s) => s.put(rec));
  if (kind === 'daily') await pruneSnapshots(db, profileId);
  db.close();
}

async function pruneSnapshots(db, profileId) {
  const all = await tx(db, 'readonly', (s) => s.getAll());
  const mine = (all || []).filter((r) => r.profileId === profileId && r.kind === 'daily').sort((a, b) => b.date.localeCompare(a.date));
  const drop = mine.slice(KEEP_DAILY);
  if (drop.length) await tx(db, 'readwrite', (s) => { drop.forEach((r) => s.delete(r.id)); });
}

export async function listSnapshots(profileId) {
  const db = await openDb();
  const all = await tx(db, 'readonly', (s) => s.getAll());
  db.close();
  return (all || [])
    .filter((r) => r.profileId === profileId)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
    .map((r) => ({ id: r.id, kind: r.kind, date: r.date, savedAt: r.savedAt, data: r.data }));
}

export async function hasSnapshotToday(profileId) {
  try {
    const db = await openDb();
    const date = new Date().toISOString().slice(0, 10);
    const all = await tx(db, 'readonly', (s) => s.getAll());
    db.close();
    return (all || []).some((r) => r.id === `${profileId}:${date}`);
  } catch { return false; }
}
