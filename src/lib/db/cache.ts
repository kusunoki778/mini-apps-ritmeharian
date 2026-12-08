import { db, type CacheEntry } from './db';

const MAX_CACHE_ENTRIES = 50;

export async function readCache<T>(key: string): Promise<CacheEntry<T> | undefined> {
  try {
    return (await db.cache.get(key)) as CacheEntry<T> | undefined;
  } catch {
    return undefined;
  }
}

export async function writeCache<T>(key: string, payload: T): Promise<void> {
  try {
    await db.cache.put({ key, fetchedAt: Date.now(), payload });
    const count = await db.cache.count();
    if (count > MAX_CACHE_ENTRIES) {
      const oldest = await db.cache
        .orderBy('fetchedAt')
        .limit(count - MAX_CACHE_ENTRIES)
        .primaryKeys();
      await db.cache.bulkDelete(oldest);
    }
  } catch {
    // Penyimpanan bisa penuh atau diblokir. Tetap gunakan data segar di memori.
  }
}
