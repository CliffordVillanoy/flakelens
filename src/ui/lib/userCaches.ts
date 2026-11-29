// Kept apart from pwa.ts: the data store calls it, and pwa.ts reads the store.

/** The build precache. Every other cache in Cache Storage could hold something derived from the user, so Clear all data deletes it. */
export const PRECACHE_PREFIX = 'flakelens-precache-';

/** Clear all data: removes every cache that is not the build precache. The precache is public build output, the same for everyone. Unregisters nothing. */
export async function clearUserCaches(cs: CacheStorage | undefined = typeof caches === 'undefined' ? undefined : caches): Promise<void> {
  if (!cs) return;
  try {
    for (const name of await cs.keys()) if (!name.startsWith(PRECACHE_PREFIX)) await cs.delete(name);
  } catch {
    // Cache Storage is blocked or failing: the data in IndexedDB is already cleared, and the worker never stores user data.
  }
}
