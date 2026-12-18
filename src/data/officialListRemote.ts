import type { User } from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import type { WordEntry } from '../types';
import { auth, db } from '../firebase';
import { OFFICIAL_LIST_YEAR } from './officialList';
import { assembleChunks, isPermissionDenied, type OfficialListMeta } from './officialListChunks';
import { installOfficialList, setOfficialListStatus } from './wordBank';

/**
 * Downloads the official list for an allow-listed account and keeps a copy on the device.
 *
 * Firestore layout (written by scripts/upload-official-list.ts, read-guarded by
 * firestore.rules → canReadOfficialList):
 *   officialLists/{year}              { year, version, entryCount, chunkCount, uploadedAt }
 *   officialLists/{year}/chunks/{n}   { index, entries: WordEntry[] }
 *
 * Outcomes:
 *   - metadata read OK, cached copy has the same version → use the cache (1 read).
 *   - metadata read OK, cache stale or missing → read every chunk, install, cache.
 *   - permission-denied → not invited (or removed): wipe this account's cached copy.
 *   - network/other error → use this account's cached copy if any, else 'offline'.
 */
interface CachedList {
  uid: string;
  year: string;
  version: string;
  entries: WordEntry[];
}

// ── Tiny IndexedDB wrapper (the list is ~1–2 MB; localStorage's ~5 MB cap is too tight) ──
const DB_NAME = 'meadowbee-official-list';
const STORE = 'lists';

function openCache(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'uid' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null); // private mode etc.: just run without a cache
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const dbh = await openCache();
  if (!dbh) return null;
  return new Promise((resolve) => {
    const tx = dbh.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => resolve(null);
    tx.oncomplete = () => dbh.close();
  });
}

const readCache = (uid: string) => withStore<CachedList>('readonly', (s) => s.get(uid));
const writeCache = (list: CachedList) => withStore('readwrite', (s) => s.put(list));
const deleteCache = (uid: string) => withStore('readwrite', (s) => s.delete(uid));

/** Wipes every cached list on this device (e.g. a parent removing the app's data). */
export async function clearAllCachedOfficialLists(): Promise<void> {
  await withStore('readwrite', (s) => s.clear());
}

function asMeta(data: Record<string, unknown> | undefined): OfficialListMeta | null {
  if (!data) return null;
  const { year, version, entryCount, chunkCount } = data;
  if (typeof version !== 'string' || typeof entryCount !== 'number' || typeof chunkCount !== 'number') return null;
  return { year: String(year ?? OFFICIAL_LIST_YEAR), version, entryCount, chunkCount };
}

// ── Loader ──

let loadGen = 0;

/** Called when the signed-in account changes. A newer call makes older loads drop their result. */
export async function loadOfficialListFor(user: User | null, emailVerified: boolean): Promise<void> {
  const gen = ++loadGen;
  if (!user || !emailVerified) {
    installOfficialList(null, 'idle');
    return;
  }
  const uid = user.uid;
  const isCurrent = () => gen === loadGen && auth.currentUser?.uid === uid;
  setOfficialListStatus('loading');

  try {
    const metaSnap = await getDocFromServer(doc(db, 'officialLists', OFFICIAL_LIST_YEAR));
    if (!isCurrent()) return;
    const meta = asMeta(metaSnap.data());
    if (!meta) {
      // Invited, but nothing has been uploaded for this year yet.
      installOfficialList(null, 'offline');
      return;
    }

    const cached = await readCache(uid);
    if (!isCurrent()) return;
    if (cached && cached.version === meta.version && cached.entries.length === meta.entryCount) {
      installOfficialList({ year: cached.year, entries: cached.entries });
      return;
    }

    const snaps = await Promise.all(
      Array.from({ length: meta.chunkCount }, (_, i) =>
        getDocFromServer(doc(db, 'officialLists', OFFICIAL_LIST_YEAR, 'chunks', String(i)))
      )
    );
    if (!isCurrent()) return;
    const entries = assembleChunks(
      meta,
      snaps.map((s) => s.data() as { index: number; entries: WordEntry[] } | undefined)
    );
    if (!entries) throw new Error('Official list download was incomplete.');
    installOfficialList({ year: meta.year, entries });
    await writeCache({ uid, year: meta.year, version: meta.version, entries });
  } catch (error) {
    if (!isCurrent()) return;
    if (isPermissionDenied(error)) {
      await deleteCache(uid);
      if (!isCurrent()) return;
      installOfficialList(null, 'not-listed');
      return;
    }
    console.warn('Official list: could not reach the server, trying this device’s copy.', error);
    const cached = await readCache(uid);
    if (!isCurrent()) return;
    if (cached) installOfficialList({ year: cached.year, entries: cached.entries });
    else installOfficialList(null, 'offline');
  }
}
