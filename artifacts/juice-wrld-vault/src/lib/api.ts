/**
 * Client for the public Juice WRLD API (https://juicewrldapi.com).
 * The API allows cross-origin browser requests, so all fetching happens client-side.
 * Responses are normalised into the small `Track` / `Album` / `Era` shapes the UI uses.
 */

export const API_ORIGIN = "https://juicewrldapi.com";
export const API_BASE = `${API_ORIGIN}/juicewrld`;

export type Category =
  "released" | "unreleased" | "unsurfaced" | "recording_session";

export interface Track {
  id: number;
  name: string;
  category: Category | string;
  /** Audio file path inside the vault. Empty when no audio has surfaced. */
  path: string;
  /** Raw `image_url` from the API (either `/assets/x.webp` or a vault file path). */
  image: string | null;
  length: string;
  era?: string;
  eraTitle?: string;
  album?: string;
  albumId?: number;
  artists?: string;
  producers?: string;
  hasLyrics?: boolean;
}

export interface SongDetail extends Track {
  trackTitles: string[];
  engineers: string;
  recordingLocations: string;
  recordDates: string;
  releaseDate: string;
  previewDate: string;
  dates: string;
  bitrate: string;
  bpm: string;
  musicalKey: string;
  additionalInfo: string;
  fileNames: string;
  instrumentals: string;
  leakType: string;
  dateLeaked: string;
  lyrics: string;
  syncedLyrics: string;
  eraDescription?: string;
  eraTimeFrame?: string;
}

export interface Album {
  id: number;
  title: string;
  type: string;
  releaseDate: string;
  description: string;
  cover: string | null;
  tracks: Track[];
}

export interface Era {
  id: number;
  name: string;
  description: string;
  timeFrame: string;
  playCount: number;
}

export interface Paged<T> {
  count: number;
  next: boolean;
  results: T[];
}

export interface Stats {
  totalSongs: number;
  categoryStats: Record<string, number>;
  eraStats: Record<string, number>;
}

/* ------------------------------------------------------------------ */
/* URLs                                                               */
/* ------------------------------------------------------------------ */

export function fileUrl(path: string) {
  return `${API_BASE}/files/download/?path=${encodeURIComponent(path)}`;
}

export function streamUrl(track: Pick<Track, "path">) {
  return track.path ? fileUrl(track.path) : null;
}

/** Full-size cover URL straight from the API. */
export function rawCoverUrl(image: string | null | undefined) {
  if (!image) return null;
  if (/^https?:\/\//.test(image)) return image;
  if (image.startsWith("/")) return `${API_ORIGIN}${image}`;
  return fileUrl(image);
}

export function isPlayable(track: Pick<Track, "path">) {
  return Boolean(track.path);
}

/* ------------------------------------------------------------------ */
/* Fetching with a tiny in-memory cache                               */
/* ------------------------------------------------------------------ */

const cache = new Map<string, Promise<unknown>>();

export function cached<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;
  const promise = loader().catch((err: unknown) => {
    cache.delete(key);
    throw err;
  });
  cache.set(key, promise);
  return promise;
}

async function getJson<T>(path: string, params?: Record<string, string>) {
  const url = new URL(`${API_BASE}${path}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== "") url.searchParams.set(k, v);
    }
  }
  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
  });
  if (res.status === 429) {
    throw new Error(
      "The vault is busy right now (rate limited). Try again in a moment.",
    );
  }
  if (!res.ok) throw new Error(`The vault responded with ${res.status}`);
  return (await res.json()) as T;
}

/* ------------------------------------------------------------------ */
/* Raw API shapes                                                     */
/* ------------------------------------------------------------------ */

interface RawEra {
  id: number;
  name: string;
  description: string;
  time_frame: string;
  play_count: number;
}

interface RawSong {
  id: number;
  name: string;
  category: string;
  era?: RawEra | null;
  path?: string;
  length?: string;
  image_url?: string | null;
  album?: string;
  credited_artists?: string;
  producers?: string;
  has_lyrics?: boolean;
  track_titles?: string[];
  engineers?: string;
  recording_locations?: string;
  record_dates?: string;
  release_date?: string;
  preview_date?: string;
  dates?: string;
  bitrate?: string;
  bpm?: string;
  key?: string;
  additional_information?: string;
  file_names?: string;
  instrumentals?: string;
  leak_type?: string;
  date_leaked?: string;
  lyrics?: string;
  synced_lyrics?: string;
}

interface RawAlbum {
  id: number;
  title: string;
  type: string;
  release_date: string;
  description: string;
  cover_url: string | null;
  songs: {
    order: number;
    path: string;
    song: Pick<RawSong, "id" | "name" | "category" | "length" | "image_url">;
  }[];
}

interface RawPage<T> {
  count: number;
  next: string | null;
  results: T[];
}

/* ------------------------------------------------------------------ */
/* Normalisers                                                        */
/* ------------------------------------------------------------------ */

export function normalizeSong(s: RawSong): Track {
  return {
    id: s.id,
    name: s.name || "Untitled",
    category: s.category,
    path: s.path ?? "",
    image: s.image_url || null,
    length: s.length ?? "",
    era: s.era?.name,
    eraTitle: s.era?.description,
    album: s.album || undefined,
    artists: s.credited_artists || undefined,
    producers: s.producers || undefined,
    hasLyrics: s.has_lyrics,
  };
}

function normalizeDetail(s: RawSong): SongDetail {
  return {
    ...normalizeSong(s),
    trackTitles: s.track_titles ?? [],
    engineers: s.engineers ?? "",
    recordingLocations: s.recording_locations ?? "",
    recordDates: s.record_dates ?? "",
    releaseDate: s.release_date ?? "",
    previewDate: s.preview_date ?? "",
    dates: s.dates ?? "",
    bitrate: s.bitrate ?? "",
    bpm: s.bpm ?? "",
    musicalKey: s.key ?? "",
    additionalInfo: s.additional_information ?? "",
    fileNames: s.file_names ?? "",
    instrumentals: s.instrumentals ?? "",
    leakType: s.leak_type ?? "",
    dateLeaked: s.date_leaked ?? "",
    lyrics: s.lyrics ?? "",
    syncedLyrics: s.synced_lyrics ?? "",
    eraDescription: s.era?.description,
    eraTimeFrame: s.era?.time_frame,
  };
}

function normalizeAlbum(a: RawAlbum): Album {
  const cover = a.cover_url || null;
  return {
    id: a.id,
    title: a.title,
    type: a.type,
    releaseDate: a.release_date,
    description: a.description,
    cover,
    tracks: [...a.songs]
      .sort((x, y) => x.order - y.order)
      .map((entry) => ({
        id: entry.song.id,
        name: entry.song.name,
        category: entry.song.category,
        path: entry.path || "",
        image: entry.song.image_url || cover,
        length: entry.song.length ?? "",
        album: a.title,
        albumId: a.id,
      })),
  };
}

/* ------------------------------------------------------------------ */
/* Public API                                                         */
/* ------------------------------------------------------------------ */

export interface SongQuery {
  search?: string;
  category?: string;
  era?: string;
  page?: number;
  pageSize?: number;
}

export function getSongs(q: SongQuery = {}): Promise<Paged<Track>> {
  const params = {
    search: q.search ?? "",
    category: q.category ?? "",
    era: q.era ?? "",
    page: String(q.page ?? 1),
    page_size: String(q.pageSize ?? 50),
  };
  const key = `songs:${JSON.stringify(params)}`;
  return cached(key, async () => {
    const data = await getJson<RawPage<RawSong>>("/songs/", params);
    return {
      count: data.count,
      next: Boolean(data.next),
      results: data.results.map(normalizeSong),
    };
  });
}

export function getSong(id: number): Promise<SongDetail> {
  return cached(`song:${id}`, async () =>
    normalizeDetail(await getJson<RawSong>(`/songs/${id}/`)),
  );
}

export function getAlbums(): Promise<Album[]> {
  return cached("albums", async () => {
    const all: Album[] = [];
    for (let page = 1; page < 10; page++) {
      const data = await getJson<RawPage<RawAlbum>>("/albums/", {
        page: String(page),
      });
      all.push(...data.results.map(normalizeAlbum));
      if (!data.next) break;
    }
    return all.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  });
}

export async function getAlbum(id: number): Promise<Album | null> {
  const albums = await getAlbums();
  return albums.find((a) => a.id === id) ?? null;
}

export function getEras(): Promise<Era[]> {
  return cached("eras", async () => {
    const all: Era[] = [];
    for (let page = 1; page < 10; page++) {
      const data = await getJson<RawPage<RawEra>>("/eras/", {
        page: String(page),
      });
      all.push(
        ...data.results.map((e) => ({
          id: e.id,
          name: e.name,
          description: e.description,
          timeFrame: e.time_frame,
          playCount: e.play_count,
        })),
      );
      if (!data.next) break;
    }
    return all;
  });
}

export function getStats(): Promise<Stats> {
  return cached("stats", async () => {
    const data = await getJson<{
      total_songs: number;
      category_stats: Record<string, number>;
      era_stats: Record<string, number>;
    }>("/stats/");
    return {
      totalSongs: data.total_songs,
      categoryStats: data.category_stats,
      eraStats: data.era_stats,
    };
  });
}
