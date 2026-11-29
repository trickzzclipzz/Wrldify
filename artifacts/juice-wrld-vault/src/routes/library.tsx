import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ArrowRight, Heart, LibraryBig } from "lucide-react";
import { MediaCard } from "@/components/music/media-card";
import { Shelf } from "@/components/music/shelf";
import {
  EmptyState,
  ErrorState,
  CardRowSkeleton,
  TrackListSkeleton,
} from "@/components/music/states";
import { TrackList } from "@/components/music/track-list";
import { getAlbums } from "@/lib/api";
import { contextTarget } from "@/components/music/target-link";
import { useApi } from "@/hooks/use-api";
import { useLibrary } from "@/player/library";
import { usePlayer } from "@/player/player";

export const Route = createFileRoute("/library")({ component: LibraryPage });

function LibraryPage() {
  const albums = useApi("albums", getAlbums);
  const { liked, recents, hydrated } = useLibrary();
  const { playContext, isContextActive, isPlaying } = usePlayer();
  const likedContext = useMemo(
    () => ({ kind: "liked" as const, name: "Liked Songs", image: null }),
    [],
  );
  if (albums.error)
    return <ErrorState error={albums.error} onRetry={albums.reload} />;
  return (
    <main className="space-y-9 px-4 pb-12 pt-7 sm:px-6">
      <header className="flex items-center gap-3">
        <div className="grid size-12 place-items-center rounded-full bg-primary/15 text-primary">
          <LibraryBig className="size-6" aria-hidden />
        </div>
        <div>
          <p className="text-sm text-subdued">Your saved music</p>
          <h1 className="font-display text-3xl font-black">Your Library</h1>
        </div>
      </header>
      <section>
        <Link
          to="/collection/tracks"
          className="group flex items-center gap-4 rounded-xl bg-gradient-to-r from-[#56317f] to-[#21172d] p-4 transition hover:brightness-110"
        >
          <div className="grid size-16 shrink-0 place-items-center rounded-md bg-gradient-to-br from-[#b779ec] to-[#392060]">
            <Heart className="size-7 fill-white/20" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-bold">Liked Songs</h2>
            <p className="text-sm text-white/70">
              {hydrated ? `${liked.length} saved tracks` : "Your saved tracks"}
            </p>
          </div>
          <ArrowRight
            className="size-5 text-white/60 transition group-hover:translate-x-1"
            aria-hidden
          />
        </Link>
      </section>
      {hydrated && recents.length > 0 && (
        <Shelf title="Recently played">
          {recents.map((ctx) => (
            <MediaCard
              key={JSON.stringify(ctx)}
              target={contextTarget(ctx)}
              image={ctx.image}
              title={ctx.name}
              subtitle={
                ctx.kind === "era"
                  ? "Era"
                  : ctx.kind === "album"
                    ? "Album"
                    : "Juice WRLD"
              }
            />
          ))}
        </Shelf>
      )}
      {hydrated && liked.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between px-2">
            <h2 className="font-display text-2xl font-bold">Saved tracks</h2>
            <Link
              to="/collection/tracks"
              className="text-sm font-bold text-subdued hover:text-white"
            >
              See all
            </Link>
          </div>
          <TrackList
            tracks={liked.slice(0, 8)}
            context={likedContext}
            secondary="era"
          />
        </section>
      )}
      <Shelf title="Albums">
        {albums.loading && !albums.data ? (
          <CardRowSkeleton />
        ) : albums.data?.length ? (
          albums.data.slice(0, 16).map((album) => {
            const ctx = {
              kind: "album" as const,
              id: album.id,
              name: album.title,
              image: album.cover,
            };
            return (
              <MediaCard
                key={album.id}
                target={{ kind: "album", id: album.id }}
                image={album.cover}
                title={album.title}
                subtitle={`${album.type} • ${album.releaseDate}`}
                onPlay={() => playContext(album.tracks, ctx)}
                active={isContextActive(ctx)}
                playing={isPlaying}
              />
            );
          })
        ) : (
          <EmptyState title="No albums available" />
        )}
      </Shelf>
      {!hydrated && <TrackListSkeleton rows={4} />}
    </main>
  );
}
