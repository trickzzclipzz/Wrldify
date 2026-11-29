import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, ListMusic, MicVocal } from "lucide-react";
import { eraMeta } from "@/lib/catalog";
import { useDominantColor } from "@/hooks/use-dominant-color";
import { usePlaybackTime, usePlayer } from "@/player/player";
import { Cover } from "@/components/music/cover";
import { LikeButton } from "@/components/music/like-button";
import { TargetLink, contextTarget } from "@/components/music/target-link";
import { contextTypeLabel } from "./context-label";
import { ProgressBar, TransportButtons } from "./transport";
import { useUi } from "./ui-state";

/** Floating mini player above the tab bar on phones. */
export function MiniPlayer() {
  const { current, isPlaying, togglePlay } = usePlayer();
  const { setFullscreen } = useUi();
  const { currentTime, duration } = usePlaybackTime();
  const color = useDominantColor(current?.image);
  if (!current) return null;
  const era = eraMeta(current.era);
  const pct = duration ? (currentTime / duration) * 100 : 0;
  return (
    <div className="px-2 pb-1">
      <div
        className="relative flex items-center gap-2 overflow-hidden rounded-md p-2 shadow-lg"
        style={{ backgroundColor: `color-mix(in srgb, ${color} 70%, #000)` }}
      >
        <button
          type="button"
          onClick={() => setFullscreen(true)}
          aria-label="Open player"
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <Cover
            image={current.image}
            size={40}
            alt=""
            className="size-10 shrink-0"
          />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">{current.name}</div>
            <div className="truncate text-xs text-white/70">
              {current.artists || "Juice WRLD"}
              {era
                ? ` • ${era.short}`
                : current.album
                  ? ` • ${current.album}`
                  : ""}
            </div>
          </div>
        </button>
        <LikeButton track={current} />
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause" : "Play"}
          className="grid size-10 shrink-0 place-items-center"
        >
          {isPlaying ? (
            <svg viewBox="0 0 16 16" className="size-6" aria-hidden>
              <rect
                x="3"
                y="2"
                width="3.5"
                height="12"
                rx="1"
                fill="currentColor"
              />
              <rect
                x="9.5"
                y="2"
                width="3.5"
                height="12"
                rx="1"
                fill="currentColor"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" className="size-6" aria-hidden>
              <path
                d="M4 2.5v11a.5.5 0 0 0 .76.43l9-5.5a.5.5 0 0 0 0-.86l-9-5.5A.5.5 0 0 0 4 2.5Z"
                fill="currentColor"
              />
            </svg>
          )}
        </button>
        <div className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-white/25">
          <div
            className="h-full rounded-full bg-white"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

/** Full-screen "Now Playing" sheet on phones. */
export function FullscreenPlayer() {
  const { current, context } = usePlayer();
  const { fullscreen, setFullscreen } = useUi();
  const color = useDominantColor(current?.image);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && setFullscreen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen, setFullscreen]);

  if (!fullscreen || !current) return null;
  const close = () => setFullscreen(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Now playing"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto animate-in slide-in-from-bottom duration-300 motion-reduce:animate-none md:hidden"
      style={{
        background: `linear-gradient(180deg, color-mix(in srgb, ${color} 90%, #000) 0%, color-mix(in srgb, ${color} 35%, #000) 60%, #000 100%)`,
      }}
    >
      <div className="flex items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),12px)]">
        <button
          type="button"
          onClick={close}
          aria-label="Close player"
          className="grid size-10 place-items-center"
        >
          <ChevronDown className="size-7" aria-hidden />
        </button>
        <div className="min-w-0 flex-1 text-center">
          {context && (
            <>
              <div className="text-[11px] uppercase tracking-widest text-white/70">
                Playing from {contextTypeLabel(context)}
              </div>
              <TargetLink
                target={contextTarget(context)}
                onClick={close}
                className="block truncate text-sm font-bold"
              >
                {context.name}
              </TargetLink>
            </>
          )}
        </div>
        <div className="size-10" />
      </div>

      <div className="flex flex-1 flex-col justify-center gap-6 px-6 py-6">
        <Cover
          image={current.image}
          size={480}
          alt={`${current.name} artwork`}
          rounded="md"
          eager
          className="mx-auto w-full max-w-[420px] shadow-[0_8px_40px_rgb(0_0_0/0.6)]"
        />
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <TargetLink
              target={{ kind: "song", id: current.id }}
              onClick={close}
              className="block truncate font-display text-2xl font-bold"
            >
              {current.name}
            </TargetLink>
            <div className="truncate text-white/70">
              {current.artists || "Juice WRLD"}
            </div>
          </div>
          <LikeButton track={current} size="lg" />
        </div>
        <ProgressBar layout="stacked" />
        <TransportButtons size="lg" />
        <div className="flex items-center justify-between text-white/80">
          <Link
            to="/lyrics"
            onClick={close}
            className="flex items-center gap-2 text-sm font-bold"
          >
            <MicVocal className="size-5" aria-hidden /> Lyrics
          </Link>
          <Link
            to="/queue"
            onClick={close}
            aria-label="Queue"
            className="flex items-center gap-2 text-sm font-bold"
          >
            Queue <ListMusic className="size-5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
