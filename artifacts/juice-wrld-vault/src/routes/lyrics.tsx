import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { Captions, Music2 } from "lucide-react";
import { Cover } from "@/components/music/cover";
import {
  EmptyState,
  ErrorState,
  TrackListSkeleton,
} from "@/components/music/states";
import { getSong } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import { usePlayer, usePlaybackTime } from "@/player/player";
import { TargetLink } from "@/components/music/target-link";

export const Route = createFileRoute("/lyrics")({ component: LyricsPage });

interface LyricLine {
  time: number;
  text: string;
}
function parseSyncedLyrics(raw: string): LyricLine[] {
  return raw.split(/\r?\n/).flatMap((line) => {
    const match = line.match(
      /^\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]\s*(.*)$/,
    );
    if (!match) return [];
    const fraction = match[3] ? Number(`0.${match[3]}`) : 0;
    return [
      {
        time: Number(match[1]) * 60 + Number(match[2]) + fraction,
        text: match[4],
      },
    ];
  });
}

function LyricsPage() {
  const { current, isPlaying } = usePlayer();
  const { currentTime } = usePlaybackTime();
  const detail = useApi(current ? `song:${current.id}` : null, () =>
    getSong(current!.id),
  );
  const lines = useMemo(
    () => parseSyncedLyrics(detail.data?.syncedLyrics ?? ""),
    [detail.data?.syncedLyrics],
  );
  const active = lines.reduce(
    (found, line, index) => (line.time <= currentTime ? index : found),
    -1,
  );

  if (!current)
    return (
      <EmptyState
        title="Nothing is playing"
        body="Start a song and its lyrics will follow here."
      />
    );
  if (detail.error)
    return <ErrorState error={detail.error} onRetry={detail.reload} />;
  if (detail.loading)
    return (
      <div className="px-4 pt-8">
        <TrackListSkeleton rows={6} />
      </div>
    );
  if (!detail.data)
    return (
      <EmptyState
        title="Song details unavailable"
        body="The public API did not return this track."
      />
    );
  const plain = detail.data.lyrics.trim();
  const synced = lines.length > 0;

  return (
    <main className="min-h-full px-4 pb-16 pt-8 sm:px-8">
      <header className="mx-auto mb-8 flex max-w-4xl items-center gap-4 border-b border-white/10 pb-6">
        <Cover image={current.image} size={88} alt="" className="size-20" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm text-primary">
            <Captions className="size-4" aria-hidden />
            {synced ? "Synced lyrics" : "Lyrics"}
          </p>
          <h1 className="truncate font-display text-2xl font-bold">
            {current.name}
          </h1>
          <p className="truncate text-sm text-subdued">
            {current.artists || "Juice WRLD"}
          </p>
        </div>
        <TargetLink
          target={{ kind: "song", id: current.id }}
          className="hidden rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white/80 hover:text-white sm:inline-flex"
        >
          Song details
        </TargetLink>
      </header>
      <section aria-label="Lyrics" className="mx-auto max-w-4xl">
        {synced ? (
          <div className="space-y-4" aria-live="polite">
            {lines.map((line, index) => (
              <p
                key={`${line.time}-${index}`}
                className={`origin-left font-display text-2xl font-bold leading-snug transition-[opacity,transform] duration-300 sm:text-4xl ${active === index ? "scale-[1.02] text-white" : "text-white/35"}`}
              >
                {line.text || (
                  <span className="inline-flex items-center gap-2 text-base font-medium">
                    <Music2 className="size-4" aria-hidden />
                    Instrumental
                  </span>
                )}
              </p>
            ))}
          </div>
        ) : plain ? (
          <pre className="whitespace-pre-wrap font-display text-xl font-semibold leading-relaxed text-white/85 sm:text-3xl">
            {plain}
          </pre>
        ) : (
          <EmptyState
            title="Lyrics not available"
            body="There is no lyric text for this track in the public vault."
          />
        )}
        {synced && !isPlaying && (
          <p className="mt-8 text-sm text-subdued">
            Lyrics are paused with playback.
          </p>
        )}
      </section>
    </main>
  );
}
