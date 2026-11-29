import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useUser } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetWrldifyMeQueryKey,
  useGetWrldifyMe,
  useUpdateWrldifyMe,
  type RecentContext,
  type SavedTrack,
  type WrldifyUserData,
  type WrldifyUserUpdate,
} from "@workspace/api-client-react";
import { toast } from "sonner";
import type { Track } from "@/lib/api";

export type PlayContext =
  | { kind: "album"; id: number; name: string; image: string | null }
  | { kind: "era"; era: string; name: string; image: string | null }
  | { kind: "category"; value: string; name: string; image: string | null }
  | { kind: "liked"; name: string; image: null }
  | { kind: "search"; q: string; name: string; image: string | null }
  | { kind: "song"; id: number; name: string; image: string | null }
  | { kind: "popular"; name: string; image: string | null }
  | { kind: "radio"; name: string; image: string | null };

export function contextKey(ctx: PlayContext | RecentContext) {
  switch (ctx.kind) {
    case "album":
    case "song":
      return `${ctx.kind}:${ctx.id}`;
    case "era":
      return `era:${ctx.era}`;
    case "category":
      return `category:${ctx.value}`;
    case "search":
      return `search:${ctx.q}`;
    default:
      return ctx.kind;
  }
}

interface LibraryValue {
  hydrated: boolean;
  liked: Track[];
  isLiked: (id: number) => boolean;
  toggleLike: (track: Track) => void;
  recents: PlayContext[];
  pushRecent: (ctx: PlayContext) => void;
  signedIn: boolean;
  syncing: boolean;
  syncError: string | null;
  displayName: string;
  saveDisplayName: (name: string) => void;
  volumePreference: number | null;
  saveVolumePreference: (volume: number) => void;
  retrySync: () => void;
}

const LibraryContext = createContext<LibraryValue | null>(null);
const LIKED_KEY = "jwv:liked";
const RECENTS_KEY = "jwv:recents";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be disabled or full; in-memory guest playback still works.
  }
}

const toSaved = (track: Track): SavedTrack => ({
  id: track.id,
  name: track.name,
  category: track.category,
  path: track.path,
  image: track.image,
  length: track.length,
  era: track.era,
  eraTitle: track.eraTitle,
  album: track.album,
  albumId: track.albumId,
  artists: track.artists,
  producers: track.producers,
  hasLyrics: track.hasLyrics,
});
const toTrack = (track: SavedTrack): Track => ({ ...track });
const toRecent = (ctx: PlayContext): RecentContext => ({ ...ctx });
const toPlayContext = (ctx: RecentContext): PlayContext => {
  switch (ctx.kind) {
    case "album":
      return { kind: ctx.kind, id: ctx.id ?? 0, name: ctx.name, image: ctx.image };
    case "song":
      return { kind: ctx.kind, id: ctx.id ?? 0, name: ctx.name, image: ctx.image };
    case "era":
      return { kind: ctx.kind, era: ctx.era ?? "", name: ctx.name, image: ctx.image };
    case "category":
      return { kind: ctx.kind, value: ctx.value ?? "", name: ctx.name, image: ctx.image };
    case "search":
      return { kind: ctx.kind, q: ctx.q ?? "", name: ctx.name, image: ctx.image };
    case "liked":
      return { kind: ctx.kind, name: ctx.name, image: null };
    case "popular":
    case "radio":
      return { kind: ctx.kind, name: ctx.name, image: ctx.image };
  }
};
const INITIAL: WrldifyUserData = {
  initialized: false,
  displayName: "",
  likedTracks: [],
  recents: [],
  preferences: { volume: 0.8 },
};

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const { isSignedIn, user } = useUser();
  const queryClient = useQueryClient();
  const signedIn = Boolean(isSignedIn && user?.id);
  const userId = signedIn ? user?.id ?? null : null;
  const meQuery = useGetWrldifyMe({
    query: { enabled: signedIn, queryKey: getGetWrldifyMeQueryKey() },
  });
  const updateMe = useUpdateWrldifyMe();
  const [guestLiked, setGuestLiked] = useState<Track[]>(() => read<Track[]>(LIKED_KEY, []));
  const [guestRecents, setGuestRecents] = useState<PlayContext[]>(() => read<PlayContext[]>(RECENTS_KEY, []));
  const [accountData, setAccountData] = useState<WrldifyUserData | null>(null);
  const [accountReady, setAccountReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const lastUserId = useRef<string | null>(null);
  const dataRef = useRef<WrldifyUserData>(INITIAL);
  const initializedForUser = useRef<string | null>(null);
  const mergeAttemptedForUser = useRef<string | null>(null);

  useEffect(() => {
    if (lastUserId.current === userId) return;
    lastUserId.current = userId;
    initializedForUser.current = null;
    mergeAttemptedForUser.current = null;
    setAccountData(null);
    setAccountReady(false);
    setSyncError(null);
    if (userId) {
      void queryClient.cancelQueries();
      queryClient.removeQueries();
      void queryClient.invalidateQueries({ queryKey: getGetWrldifyMeQueryKey() });
    } else {
      setGuestLiked(read<Track[]>(LIKED_KEY, []));
      setGuestRecents(read<PlayContext[]>(RECENTS_KEY, []));
    }
  }, [userId, queryClient]);

  useEffect(() => {
    if (!signedIn || !userId || !meQuery.data || initializedForUser.current === userId) return;
    const remote = meQuery.data;
    initializedForUser.current = userId;
    setSyncError(null);
    if (!remote.initialized && mergeAttemptedForUser.current !== userId) {
      mergeAttemptedForUser.current = userId;
      const guestLikes = read<Track[]>(LIKED_KEY, []);
      const guestHistory = read<PlayContext[]>(RECENTS_KEY, []);
      const mergedLikes = [...guestLikes, ...remote.likedTracks.map(toTrack)]
        .filter((track, index, all) => all.findIndex((item) => item.id === track.id) === index)
        .slice(0, 1000);
      const mergedRecents = [...guestHistory, ...remote.recents.map(toPlayContext)]
        .filter((ctx, index, all) => all.findIndex((item) => contextKey(item) === contextKey(ctx)) === index)
        .slice(0, 12);
      const merged: WrldifyUserData = {
        ...remote,
        initialized: true,
        displayName: remote.displayName || user?.fullName || user?.firstName || "",
        likedTracks: mergedLikes.map(toSaved),
        recents: mergedRecents.map(toRecent),
      };
      dataRef.current = merged;
      setAccountData(merged);
      setAccountReady(true);
      const payload: WrldifyUserUpdate = {
        displayName: merged.displayName,
        likedTracks: merged.likedTracks,
        recents: merged.recents,
        preferences: merged.preferences,
      };
      updateMe.mutate({ data: payload }, {
        onSuccess: (saved) => {
          if (lastUserId.current !== userId) return;
          const next = { ...saved, initialized: true };
          dataRef.current = next;
          setAccountData(next);
          setSyncError(null);
          queryClient.setQueryData(getGetWrldifyMeQueryKey(), next);
        },
        onError: () => {
          if (lastUserId.current === userId) setSyncError("Your library is on this device, but has not synced yet.");
        },
      });
      return;
    }
    const normalized = { ...remote, initialized: true };
    dataRef.current = normalized;
    setAccountData(normalized);
    setAccountReady(true);
  }, [signedIn, userId, meQuery.data, user, updateMe, queryClient, retry]);

  useEffect(() => {
    if (meQuery.isError && signedIn) setSyncError("Your Wrldify library could not be loaded.");
  }, [meQuery.isError, signedIn, retry]);

  const persist = useCallback((next: WrldifyUserData) => {
    if (!userId) return;
    dataRef.current = next;
    setAccountData(next);
    setSyncError(null);
    const payload: WrldifyUserUpdate = {
      displayName: next.displayName,
      likedTracks: next.likedTracks,
      recents: next.recents,
      preferences: next.preferences,
    };
    updateMe.mutate({ data: payload }, {
      onSuccess: (saved) => {
        if (lastUserId.current !== userId) return;
        const current = dataRef.current;
        // Keep newer local edits if another mutation completed out of order.
        const result = JSON.stringify(saved) === JSON.stringify(payload) ? saved : current;
        dataRef.current = { ...result, initialized: true };
        setAccountData(dataRef.current);
        setSyncError(null);
        queryClient.setQueryData(getGetWrldifyMeQueryKey(), dataRef.current);
      },
      onError: () => {
        if (lastUserId.current === userId) setSyncError("Some changes have not synced. Try again when you're back online.");
      },
    });
  }, [userId, updateMe, queryClient]);

  const liked = signedIn ? (accountData?.likedTracks ?? []).map(toTrack) : guestLiked;
  const recents = signedIn ? (accountData?.recents ?? []).map(toPlayContext) : guestRecents;
  const likedIds = useMemo(() => new Set(liked.map((track) => track.id)), [liked]);
  const isLiked = useCallback((id: number) => likedIds.has(id), [likedIds]);

  const toggleLike = useCallback((track: Track) => {
    const currentLikes = signedIn ? (dataRef.current?.likedTracks ?? []).map(toTrack) : guestLiked;
    const exists = currentLikes.some((item) => item.id === track.id);
    const next = exists ? currentLikes.filter((item) => item.id !== track.id) : [track, ...currentLikes];
    if (signedIn) {
      persist({ ...dataRef.current, initialized: true, likedTracks: next.map(toSaved) });
    } else {
      write(LIKED_KEY, next);
      setGuestLiked(next);
    }
    toast(exists ? "Removed from Liked Songs" : "Added to Liked Songs");
  }, [signedIn, guestLiked, persist]);

  const pushRecent = useCallback((ctx: PlayContext) => {
    const current = signedIn ? (dataRef.current?.recents ?? []).map(toPlayContext) : guestRecents;
    const key = contextKey(ctx);
    const next = [ctx, ...current.filter((item) => contextKey(item) !== key)].slice(0, 12);
    if (signedIn) persist({ ...dataRef.current, initialized: true, recents: next.map(toRecent) });
    else {
      write(RECENTS_KEY, next);
      setGuestRecents(next);
    }
  }, [signedIn, guestRecents, persist]);

  const saveDisplayName = useCallback((name: string) => {
    if (!signedIn) return;
    persist({ ...dataRef.current, initialized: true, displayName: name.trim().slice(0, 80) });
  }, [signedIn, persist]);

  const saveVolumePreference = useCallback((volume: number) => {
    const clamped = Math.min(1, Math.max(0, volume));
    if (signedIn) persist({ ...dataRef.current, initialized: true, preferences: { volume: clamped } });
  }, [signedIn, persist]);

  const value = useMemo<LibraryValue>(() => ({
    hydrated: !signedIn || accountReady,
    liked,
    isLiked,
    toggleLike,
    recents,
    pushRecent,
    signedIn,
    syncing: signedIn && (meQuery.isLoading || updateMe.isPending),
    syncError,
    displayName: signedIn ? accountData?.displayName ?? "" : "",
    saveDisplayName,
    volumePreference: signedIn && accountReady ? accountData?.preferences.volume ?? 0.8 : null,
    saveVolumePreference,
    retrySync: () => {
      setSyncError(null);
      setRetry((value) => value + 1);
      void meQuery.refetch();
    },
  }), [signedIn, accountReady, liked, isLiked, toggleLike, recents, pushRecent, meQuery.isLoading, meQuery.isError, updateMe.isPending, syncError, accountData, saveDisplayName, saveVolumePreference]);

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used inside LibraryProvider");
  return ctx;
}
