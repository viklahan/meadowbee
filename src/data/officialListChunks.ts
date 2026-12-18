import type { WordEntry } from '../types';

/**
 * Pure helpers shared by the app loader (officialListRemote.ts) and the upload script.
 * No Firebase imports, so the Node test runner can use them.
 */
export interface OfficialListMeta {
  year: string;
  version: string;
  entryCount: number;
  chunkCount: number;
}

/** Firestore documents max out at 1 MiB; stay well below it. */
export const CHUNK_TARGET_BYTES = 700_000;

/** Splits entries into consecutive chunks of at most `targetBytes` of JSON each. */
export function chunkEntries(entries: WordEntry[], targetBytes = CHUNK_TARGET_BYTES): WordEntry[][] {
  const chunks: WordEntry[][] = [];
  let current: WordEntry[] = [];
  let size = 2;
  for (const e of entries) {
    const n = new TextEncoder().encode(JSON.stringify(e)).length + 1;
    if (n + 2 > targetBytes) throw new Error(`A single entry is larger than ${targetBytes} bytes.`);
    if (current.length && size + n > targetBytes) {
      chunks.push(current);
      current = [];
      size = 2;
    }
    current.push(e);
    size += n;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

/** Joins downloaded chunks into one list, refusing anything incomplete or inconsistent. */
export function assembleChunks(
  meta: OfficialListMeta,
  chunks: ({ index: number; entries: WordEntry[] } | undefined)[]
): WordEntry[] | null {
  if (chunks.length !== meta.chunkCount || chunks.some((c) => !c)) return null;
  const sorted = [...(chunks as { index: number; entries: WordEntry[] }[])].sort((a, b) => a.index - b.index);
  if (sorted.some((c, i) => c.index !== i || !Array.isArray(c.entries))) return null;
  const entries = sorted.flatMap((c) => c.entries);
  return entries.length === meta.entryCount ? entries : null;
}

export function isPermissionDenied(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code ?? '';
  return code === 'permission-denied' || code === 'firestore/permission-denied';
}
