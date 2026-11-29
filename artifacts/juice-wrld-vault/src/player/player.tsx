import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import { isPlayable, rawCoverUrl, streamUrl, type Track } from "@/lib/api";
import { parseLength, shuffleArray } from "@/lib/format";
import { contextKey, useLibrary, type PlayContext } from "./library";

export type RepeatMode = "off" | "all" | "one";

interface QueueState {
  /** Playable tracks of the current context, in original order. */
  tracks: Track[];
  /** Play order (indices into `tracks`); shuffled when shuffle is on. */
  order: number[];
  /** Position in `order` of the current (or last) context track. */
  pos: number;
  /** Tracks the listener queued manually; they play before the context continues. */
  manual: Track[];
  current: Track | null;
  fromManual: boolean;
  context: PlayContext | null;
}

export interface UpcomingItem {
  track: Track;
  manual: boolean;
  index: number;
}

interface PlayerValue {
  current: Track | null;
  context: PlayContext | null;
  isPlaying: boolean;
  isLoading: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  volume: number;
  muted: boolean;
  upcoming: UpcomingItem[];
  audio: HTMLAudioElement | null;
  playTracks: (
    list: Track[],
    startIndex: number,
    ctx: PlayContext,
    opts?: { shuffle?: boolean },
  ) => void;
  /** Play button behaviour for a collection: toggle if active, else start it. */
  playContext: (list: Track[], ctx: PlayContext) => void;
  isContextActive: (ctx: PlayContext) => boolean;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  addToQueue: (track: Track) => void;
  jumpTo: (item: UpcomingItem) => void;
  removeFromQueue: (manualIndex: number) => void;
  clearQueue: () => void;
}

const PlayerContext = createContext<PlayerValue | null>(null);

const EMPTY: QueueState = {
  tracks: [],
  order: [],
  pos: -1,
  manual: [],
  current: null,
  fromManual: false,
  context: null,
};

const VOLUME_KEY = "jwv:volume";
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function readInitialVolume() {
  try {
    const saved = Number(window.localStorage.getItem(VOLUME_KEY));
    return saved > 0 && saved <= 1 ? saved : 0.8;
  } catch {
    return 0.8;
  }
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { pushRecent, signedIn, volumePreference, saveVolumePreference } = useLibrary();
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [queue, setQueue] = useState<QueueState>(EMPTY);
  const qRef = useRef<QueueState>(EMPTY);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const settingsRef = useRef({ shuffle: false, repeat: "off" as RepeatMode });
  const [volume, setVolumeState] = useState(readInitialVolume);
  const [muted, setMuted] = useState(false);
  const errorStreak = useRef(0);

  useEffect(() => {
    if (signedIn && volumePreference !== null) {
      setVolumeState(volumePreference);
      setMuted(volumePreference === 0);
    }
  }, [signedIn, volumePreference]);

  const commit = useCallback((next: QueueState) => {
    qRef.current = next;
    setQueue(next);
  }, []);

  /* ---------------- audio element ---------------- */

  useEffect(() => {
    const el = new Audio();
    el.preload = "auto";
    audioRef.current = el;
    // This publishes the browser-created element to consumers such as lyrics.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAudio(el);
    return () => {
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, []);

  useEffect(() => {
    const el = audioRef.current;
    if (el) el.volume = muted ? 0 : volume;
  }, [audio, volume, muted]);

  const load = useCallback((track: Track) => {
    const el = audioRef.current;
    const url = streamUrl(track);
    if (!el || !url) return;
    el.src = url;
    setIsLoading(true);
    el.play().catch((err: unknown) => {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError") {
        setIsPlaying(false);
        setIsLoading(false);
        toast("Tap play to start listening");
      }
      // AbortError: a newer track replaced this one, safe to ignore.
    });
  }, []);

  /* ---------------- navigation ---------------- */

  const advance = useCallback(
    (auto: boolean, ignoreRepeatOne = false) => {
      const el = audioRef.current;
      const q = qRef.current;
      const { repeat: rep, shuffle: shuf } = settingsRef.current;
      if (auto && rep === "one" && !ignoreRepeatOne && el && q.current) {
        el.currentTime = 0;
        void el.play().catch(() => undefined);
        return;
      }
      if (q.manual.length) {
        const [track, ...rest] = q.manual;
        commit({ ...q, manual: rest, current: track, fromManual: true });
        load(track);
        return;
      }
      if (!q.order.length) {
        el?.pause();
        return;
      }
      let pos = q.pos + 1;
      let order = q.order;
      if (pos >= order.length) {
        if (rep === "all" || !auto) {
          pos = 0;
          if (shuf) order = shuffleArray(order);
        } else {
          el?.pause();
          if (el) el.currentTime = 0;
          return;
        }
      }
      const track = q.tracks[order[pos]];
      commit({ ...q, order, pos, current: track, fromManual: false });
      load(track);
    },
    [commit, load],
  );

  const next = useCallback(() => advance(false), [advance]);

  const prev = useCallback(() => {
    const el = audioRef.current;
    const q = qRef.current;
    if (!el) return;
    if (el.currentTime > 3 || !q.order.length) {
      el.currentTime = 0;
      return;
    }
    let pos = q.fromManual ? q.pos : q.pos - 1;
    if (pos < 0) {
      if (settingsRef.current.repeat === "all") pos = q.order.length - 1;
      else {
        el.currentTime = 0;
        return;
      }
    }
    const track = q.tracks[q.order[pos]];
    commit({ ...q, pos, current: track, fromManual: false });
    load(track);
  }, [commit, load]);

  const playTracks = useCallback<PlayerValue["playTracks"]>(
    (list, startIndex, ctx, opts) => {
      const playable = list.filter(isPlayable);
      if (!playable.length) {
        toast.error("No audio has surfaced for these songs yet");
        return;
      }
      const wantShuffle = opts?.shuffle ?? settingsRef.current.shuffle;
      if (opts?.shuffle !== undefined) {
        settingsRef.current.shuffle = opts.shuffle;
        setShuffle(opts.shuffle);
      }
      const requested = list[startIndex];
      let start =
        requested && isPlayable(requested) ? playable.indexOf(requested) : -1;
      if (start < 0) {
        if (requested && !isPlayable(requested)) {
          toast("No audio for that one yet, playing the next available song");
        }
        start = wantShuffle
          ? Math.floor(Math.random() * playable.length)
          : Math.max(
              0,
              playable.findIndex((t) => list.indexOf(t) > startIndex),
            );
      }
      const all = range(playable.length);
      const order = wantShuffle
        ? [start, ...shuffleArray(all.filter((i) => i !== start))]
        : all;
      const pos = wantShuffle ? 0 : start;
      errorStreak.current = 0;
      commit({
        tracks: playable,
        order,
        pos,
        manual: qRef.current.manual,
        current: playable[start],
        fromManual: false,
        context: ctx,
      });
      load(playable[start]);
      pushRecent(ctx);
    },
    [commit, load, pushRecent],
  );

  const togglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!qRef.current.current) return;
    if (el.paused) {
      el.play().catch(() => toast("Playback was blocked, tap play again"));
    } else {
      el.pause();
    }
  }, []);

  const activeContext = queue.context;
  const activeTrack = queue.current;
  const isContextActive = useCallback(
    (ctx: PlayContext) =>
      activeContext !== null &&
      contextKey(activeContext) === contextKey(ctx) &&
      activeTrack !== null,
    [activeContext, activeTrack],
  );

  const playContext = useCallback(
    (list: Track[], ctx: PlayContext) => {
      if (isContextActive(ctx)) togglePlay();
      else playTracks(list, 0, ctx);
    },
    [isContextActive, playTracks, togglePlay],
  );

  const seek = useCallback((seconds: number) => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(seconds)) return;
    el.currentTime = Math.max(0, seconds);
  }, []);

  const toggleShuffle = useCallback(() => {
    const on = !settingsRef.current.shuffle;
    settingsRef.current.shuffle = on;
    setShuffle(on);
    const q = qRef.current;
    if (!q.tracks.length) return;
    const all = range(q.tracks.length);
    const curIdx = q.order[q.pos] ?? 0;
    if (on) {
      commit({
        ...q,
        order: [curIdx, ...shuffleArray(all.filter((i) => i !== curIdx))],
        pos: 0,
      });
    } else {
      commit({ ...q, order: all, pos: curIdx });
    }
  }, [commit]);

  const cycleRepeat = useCallback(() => {
    const nextMode: RepeatMode =
      settingsRef.current.repeat === "off"
        ? "all"
        : settingsRef.current.repeat === "all"
          ? "one"
          : "off";
    settingsRef.current.repeat = nextMode;
    setRepeat(nextMode);
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.min(1, Math.max(0, v));
    setVolumeState(clamped);
    setMuted(clamped === 0);
    if (signedIn) {
      saveVolumePreference(clamped);
    } else {
      try {
        if (clamped > 0) window.localStorage.setItem(VOLUME_KEY, String(clamped));
      } catch {
        /* ignore */
      }
    }
  }, [signedIn, saveVolumePreference]);

  const toggleMute = useCallback(() => {
    if (muted) {
      if (volume === 0) setVolumeState(0.5);
      setMuted(false);
    } else {
      setMuted(true);
    }
  }, [muted, volume]);

  const addToQueue = useCallback(
    (track: Track) => {
      if (!isPlayable(track)) {
        toast.error("No audio has surfaced for this song yet");
        return;
      }
      const q = qRef.current;
      if (!q.current) {
        commit({
          ...EMPTY,
          tracks: [track],
          order: [0],
          pos: 0,
          current: track,
          context: {
            kind: "song",
            id: track.id,
            name: track.name,
            image: track.image,
          },
        });
        load(track);
        return;
      }
      commit({ ...q, manual: [...q.manual, track] });
      toast("Added to queue");
    },
    [commit, load],
  );

  const jumpTo = useCallback(
    (item: UpcomingItem) => {
      const q = qRef.current;
      if (item.manual) {
        const track = q.manual[item.index];
        if (!track) return;
        commit({
          ...q,
          manual: q.manual.slice(item.index + 1),
          current: track,
          fromManual: true,
        });
        load(track);
      } else {
        const pos = item.index;
        const track = q.tracks[q.order[pos]];
        if (!track) return;
        commit({ ...q, pos, current: track, fromManual: false });
        load(track);
      }
    },
    [commit, load],
  );

  const removeFromQueue = useCallback(
    (manualIndex: number) => {
      const q = qRef.current;
      commit({ ...q, manual: q.manual.filter((_, i) => i !== manualIndex) });
    },
    [commit],
  );

  const clearQueue = useCallback(() => {
    const q = qRef.current;
    commit({ ...q, manual: [] });
  }, [commit]);

  /* ---------------- audio events ---------------- */

  const advanceRef = useRef(advance);
  useEffect(() => {
    advanceRef.current = advance;
  }, [advance]);

  useEffect(() => {
    if (!audio) return;
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onWaiting = () => setIsLoading(true);
    const onPlaying = () => {
      setIsLoading(false);
      errorStreak.current = 0;
    };
    const onCanPlay = () => setIsLoading(false);
    const onEnded = () => advanceRef.current(true);
    const onError = () => {
      if (!audio.getAttribute("src")) return;
      setIsLoading(false);
      const name = qRef.current.current?.name ?? "this song";
      toast.error(`Couldn't stream "${name}"`, {
        description: "Skipping to the next song.",
      });
      if (errorStreak.current < 3 && qRef.current.tracks.length > 1) {
        errorStreak.current += 1;
        advanceRef.current(true, true);
      }
    };
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, [audio]);

  /* ---------------- media session + title ---------------- */

  const current = queue.current;

  useEffect(() => {
    if (!current) return;
    const original = document.title;
    document.title = `${current.name} • Juice WRLD`;
    return () => {
      document.title = original;
    };
  }, [current]);

  useEffect(() => {
    if (!current || !("mediaSession" in navigator)) return;
    const artwork = [
      { src: rawCoverUrl(current.image), sizes: "1000x1000" },
    ].filter((a): a is { src: string; sizes: string; type?: string } =>
      Boolean(a.src),
    );
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.name,
      artist: "Juice WRLD",
      album: current.album ?? current.eraTitle ?? "Wrldify",
      artwork,
    });
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => void audioRef.current?.play()],
      ["pause", () => audioRef.current?.pause()],
      ["previoustrack", () => prev()],
      ["nexttrack", () => next()],
      ["seekto", (d) => d.seekTime !== undefined && seek(d.seekTime)],
      ["seekbackward", () => seek((audioRef.current?.currentTime ?? 0) - 10)],
      ["seekforward", () => seek((audioRef.current?.currentTime ?? 0) + 10)],
    ];
    for (const [action, handler] of handlers) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        /* unsupported action */
      }
    }
  }, [current, next, prev, seek]);

  /* ---------------- keyboard: space = play/pause ---------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName))
      )
        return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay]);

  const upcoming = useMemo<UpcomingItem[]>(() => {
    const manual = queue.manual.map((track, index) => ({
      track,
      manual: true,
      index,
    }));
    const rest = queue.order.slice(queue.pos + 1).map((i, k) => ({
      track: queue.tracks[i],
      manual: false,
      index: queue.pos + 1 + k,
    }));
    return [...manual, ...rest];
  }, [queue]);

  const value = useMemo<PlayerValue>(
    () => ({
      current,
      context: queue.context,
      isPlaying,
      isLoading,
      shuffle,
      repeat,
      volume,
      muted,
      upcoming,
      audio,
      playTracks,
      playContext,
      isContextActive,
      togglePlay,
      next,
      prev,
      seek,
      toggleShuffle,
      cycleRepeat,
      setVolume,
      toggleMute,
      addToQueue,
      jumpTo,
      removeFromQueue,
      clearQueue,
    }),
    [
      current,
      queue.context,
      isPlaying,
      isLoading,
      shuffle,
      repeat,
      volume,
      muted,
      upcoming,
      audio,
      playTracks,
      playContext,
      isContextActive,
      togglePlay,
      next,
      prev,
      seek,
      toggleShuffle,
      cycleRepeat,
      setVolume,
      toggleMute,
      addToQueue,
      jumpTo,
      removeFromQueue,
      clearQueue,
    ],
  );

  return (
    <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}

/* ---------------- playback time (subscribed outside React state) ---------------- */

const TIME_EVENTS = [
  "timeupdate",
  "durationchange",
  "loadedmetadata",
  "seeked",
  "emptied",
  "progress",
];

/** Current time / duration of the audio element, re-rendering on timeupdate. */
export function usePlaybackTime() {
  const { audio, current } = usePlayer();
  const subscribe = useCallback(
    (cb: () => void) => {
      if (!audio) return () => undefined;
      TIME_EVENTS.forEach((e) => audio.addEventListener(e, cb));
      return () => TIME_EVENTS.forEach((e) => audio.removeEventListener(e, cb));
    },
    [audio],
  );
  const currentTime = useSyncExternalStore(
    subscribe,
    () => (audio ? Math.floor(audio.currentTime * 4) / 4 : 0),
    () => 0,
  );
  const rawDuration = useSyncExternalStore(
    subscribe,
    () => (audio ? audio.duration : 0),
    () => 0,
  );
  const duration =
    Number.isFinite(rawDuration) && rawDuration > 0
      ? rawDuration
      : parseLength(current?.length);
  return { currentTime: current ? currentTime : 0, duration };
}
