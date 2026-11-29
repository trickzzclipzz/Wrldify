import { useEffect, useRef, useState } from "react";
import { Shuffle } from "lucide-react";
import type { Track } from "@/lib/api";
import { cn } from "@/lib/utils";
import { usePlayer } from "@/player/player";
import type { PlayContext } from "@/player/library";
import { PlayButton } from "./play-button";

interface CollectionViewProps {
  color: string;
  art: React.ReactNode;
  type: string;
  title: string;
  description?: React.ReactNode;
  meta?: React.ReactNode;
  tracks: Track[];
  context: PlayContext;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

function titleSize(title: string) {
  if (title.length <= 14) return "text-5xl sm:text-6xl lg:text-8xl";
  if (title.length <= 28) return "text-4xl sm:text-5xl lg:text-6xl";
  return "text-3xl sm:text-4xl lg:text-5xl";
}

/**
 * The shared album / era / playlist page layout: tinted header with artwork,
 * a sticky title bar that fades in on scroll, and the play/shuffle action row.
 */
export function CollectionView({
  color,
  art,
  type,
  title,
  description,
  meta,
  tracks,
  context,
  actions,
  children,
}: CollectionViewProps) {
  const {
    isContextActive,
    isPlaying,
    isLoading,
    playContext,
    playTracks,
    shuffle,
    toggleShuffle,
  } = usePlayer();
  const active = isContextActive(context);
  const sentinel = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting),
      { rootMargin: "-64px 0px 0px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onPlay = () => playContext(tracks, context);
  const onShuffle = () => {
    if (active) toggleShuffle();
    else playTracks(tracks, -1, context, { shuffle: true });
  };

  return (
    <div className="relative">
      {/* sticky mini header */}
      <div
        className={cn(
          "sticky top-0 z-20 -mb-16 flex h-16 items-center gap-3 px-4 transition-opacity duration-200 sm:px-6",
          stuck ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        style={{
          backgroundColor: `color-mix(in srgb, ${color} 55%, #121212)`,
        }}
        aria-hidden={!stuck}
      >
        <PlayButton
          size="sm"
          playing={active && isPlaying}
          loading={isLoading}
          onClick={onPlay}
          label={`${active && isPlaying ? "Pause" : "Play"} ${title}`}
        />
        <span className="truncate font-display text-xl font-bold">{title}</span>
      </div>

      {/* header */}
      <header
        className="relative px-4 pb-6 pt-16 sm:px-6 md:pt-20"
        style={{
          background: `linear-gradient(180deg, color-mix(in srgb, ${color} 85%, #000) 0%, color-mix(in srgb, ${color} 55%, #121212) 100%)`,
        }}
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-6">
          <div className="mx-auto w-[min(60vw,232px)] shrink-0 shadow-[0_4px_60px_rgb(0_0_0/0.5)] sm:mx-0 sm:w-[192px] lg:w-[232px]">
            {art}
          </div>
          <div className="min-w-0 flex-1">
            <div className="hidden text-sm font-medium sm:block">{type}</div>
            <h1
              className={cn(
                "my-1 line-clamp-3 break-words font-display font-black leading-[1.05] tracking-[-0.04em] sm:my-2",
                titleSize(title),
              )}
            >
              {title}
            </h1>
            {description && (
              <div className="mt-2 line-clamp-2 text-sm text-white/70">
                {description}
              </div>
            )}
            {meta && (
              <div className="mt-2 flex flex-wrap items-center gap-x-1 text-sm text-white/90">
                {meta}
              </div>
            )}
          </div>
        </div>
      </header>
      <div ref={sentinel} aria-hidden />

      {/* body */}
      <div
        className="min-h-[50vh]"
        style={{
          background: `linear-gradient(180deg, color-mix(in srgb, ${color} 30%, #121212) 0, #121212 240px)`,
        }}
      >
        <div className="flex items-center gap-5 px-4 py-5 sm:px-6 sm:py-6">
          <PlayButton
            playing={active && isPlaying}
            loading={isLoading}
            onClick={onPlay}
            label={`${active && isPlaying ? "Pause" : "Play"} ${title}`}
          />
          <button
            type="button"
            onClick={onShuffle}
            aria-label="Shuffle play"
            aria-pressed={active && shuffle}
            className={cn(
              "relative grid size-10 place-items-center rounded-full transition-colors",
              active && shuffle
                ? "text-primary"
                : "text-subdued hover:text-white",
            )}
          >
            <Shuffle className="size-7" aria-hidden />
            {active && shuffle && (
              <span className="absolute bottom-0 size-1 rounded-full bg-primary" />
            )}
          </button>
          {actions}
        </div>
        {children}
      </div>
    </div>
  );
}

export function MetaDot() {
  return (
    <span aria-hidden className="mx-1">
      •
    </span>
  );
}
