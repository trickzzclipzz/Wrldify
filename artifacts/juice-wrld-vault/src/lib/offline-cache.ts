const CACHE_NAME = "wrldify-offline-audio-v1";

export async function isTrackCached(url?: string): Promise<boolean> {
  if (!url || typeof caches === "undefined") return false;
  try {
    const cache = await caches.open(CACHE_NAME);
    const match = await cache.match(url);
    return Boolean(match);
  } catch {
    return false;
  }
}

export async function cacheTrackAudio(url?: string): Promise<boolean> {
  if (!url || typeof caches === "undefined") return false;
  try {
    const cache = await caches.open(CACHE_NAME);
    const res = await fetch(url);
    if (!res.ok) return false;
    await cache.put(url, res.clone());
    return true;
  } catch {
    return false;
  }
}

export async function removeCachedTrack(url?: string): Promise<void> {
  if (!url || typeof caches === "undefined") return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.delete(url);
  } catch {}
}
