import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { CalendarDays, Disc3, Heart, Music2, Play } from "lucide-react";
import { Cover } from "@/components/music/cover";
import {
  EmptyState,
  ErrorState,
  TrackListSkeleton,
} from "@/components/music/states";
import { TargetLink } from "@/components/music/target-link";
import { getSong } from "@/lib/api";
import { eraMeta } from "@/lib/catalog";
import { useApi } from "@/hooks/use-api";
import { useLibrary, type PlayContext } from "@/player/library";
import { usePlayer } from "@/player/player";

export const Route = createFileRoute("/song/$songId")({ component: SongPage });

function SongPage() {
  const { songId } = Route.useParams();
  const id = /^\d+$/.test(songId) ? Number(songId) : NaN;
  const detail = useApi(
    Number.isSafeInteger(id) && id > 0 ? `song:${id}` : null,
    () => getSong(id),
  );
  const { playTracks } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();
  const song = detail.data;
  const context = useMemo<PlayContext | null>(
    () =>
      song
        ? {
            kind: "song",
            id: song.id,
            name: song.name,
            image: song.image,
          }
        : null,
    [song],
  );

  if (!Number.isSafeInteger(id) || id < 1)
    return (
      <EmptyState title="Invalid song" body="This song address is not valid." />
    );
  if (detail.error)
    return <ErrorState error={detail.error} onRetry={detail.reload} />;
  if (detail.loading) return <TrackListSkeleton rows={5} />;
  if (!song)
    return (
      <EmptyState
        title="Song not found"
        body="This song is not available in the public vault."
      />
    );

  const facts = [
    ["Release date", song.releaseDate],
    ["Preview date", song.previewDate],
    ["Recorded", song.recordDates],
    ["Recording locations", song.recordingLocations],
    ["Engineers", song.engineers],
    ["Producers", song.producers],
    ["Artists", song.artists],
    ["BPM", song.bpm],
    ["Key", song.musicalKey],
    ["Leak type", song.leakType],
    ["Date leaked", song.dateLeaked],
    ["Bitrate", song.bitrate],
    ["File names", song.fileNames],
    ["Instrumentals", song.instrumentals],
    ["Additional info", song.additionalInfo],
    ["Alternate titles", song.trackTitles.join(", ")],
    ["Dates", song.dates],
  ].filter(([, value]) => Boolean(value));
  const era = eraMeta(song.era);
  const liked = isLiked(song.id);

  return (
    <article className="pb-16">
      <header className="bg-gradient-to-b from-[#40245f] via-[#21162d] to-surface px-4 pb-8 pt-10 sm:px-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-7 sm:flex-row sm:items-end">
          <Cover
            image={song.image}
            size={360}
            alt={`${song.name} artwork`}
            className="w-[min(68vw,280px)] shadow-2xl"
            eager
          />
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white/70">
              Song details
            </p>
            <h1 className="mt-2 break-words font-display text-4xl font-black tracking-tight sm:text-6xl">
              {song.name}
            </h1>
            <p className="mt-3 text-white/75">
              {song.artists || "Juice WRLD"}
              {song.album ? ` • ${song.album}` : ""}
            </p>
            {song.era && (
              <TargetLink
                target={{ kind: "era", era: song.era }}
                className="mt-2 inline-block text-sm text-white/65 hover:text-white"
              >
                {era?.title ?? song.eraTitle ?? song.era}
              </TargetLink>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
              <button
                type="button"
                onClick={() => context && playTracks([song], 0, context)}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-black transition hover:scale-[1.03]"
              >
                <Play className="size-4 fill-current" aria-hidden /> Play
              </button>
              <button
                type="button"
                onClick={() => toggleLike(song)}
                aria-label={
                  liked ? "Remove from Liked Songs" : "Save to Liked Songs"
                }
                className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-3 text-sm font-semibold text-white/80 hover:border-white/50 hover:text-white"
              >
                <Heart
                  className={`size-4 ${liked ? "fill-primary text-primary" : ""}`}
                  aria-hidden
                />{" "}
                {liked ? "Saved" : "Save"}
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-10 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)]">
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Music2 className="size-5 text-primary" aria-hidden />
            <h2 className="font-display text-2xl font-bold">Lyrics</h2>
          </div>
          {song.lyrics.trim() ? (
            <pre className="whitespace-pre-wrap font-sans text-base leading-8 text-white/85">
              {song.lyrics}
            </pre>
          ) : (
            <EmptyState
              title="Lyrics unavailable"
              body="The public vault has no lyric transcription for this track."
            />
          )}
        </section>
        <aside className="space-y-6">
          {song.album && song.albumId && (
            <TargetLink
              target={{ kind: "album", id: song.albumId }}
              className="flex items-center gap-3 rounded-lg bg-white/[0.05] p-3 hover:bg-white/10"
            >
              <Disc3 className="size-5 text-primary" aria-hidden />
              <span className="text-sm text-white/75">
                From <strong className="text-white">{song.album}</strong>
              </span>
            </TargetLink>
          )}
          <section>
            <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-bold">
              <CalendarDays className="size-5 text-primary" aria-hidden />
              Credits &amp; dates
            </h2>
            {facts.length ? (
              <dl className="divide-y divide-white/10 rounded-lg bg-white/[0.035] px-4">
                {facts.map(([label, value]) => (
                  <div
                    key={label}
                    className="grid gap-1 py-3 sm:grid-cols-[minmax(110px,0.7fr)_1fr]"
                  >
                    <dt className="text-sm text-subdued">{label}</dt>
                    <dd className="break-words text-sm text-white/90">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="rounded-lg bg-white/[0.035] p-4 text-sm text-subdued">
                No additional credits or dates were supplied by the API.
              </p>
            )}
          </section>
        </aside>
      </div>
    </article>
  );
}
