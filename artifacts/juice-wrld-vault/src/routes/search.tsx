import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { BrowseTile } from "@/components/music/browse-tile";
import { MediaCard } from "@/components/music/media-card";
import { Shelf } from "@/components/music/shelf";
import {
  EmptyState,
  ErrorState,
  TrackListSkeleton,
  CardRowSkeleton,
} from "@/components/music/states";
import { TrackList } from "@/components/music/track-list";
import { getAlbums, getSongs, type Album } from "@/lib/api";
import { CATEGORIES, ERAS } from "@/lib/catalog";
import { useApi } from "@/hooks/use-api";
import { usePlayer } from "@/player/player";
import type { PlayContext } from "@/player/library";

export const Route = createFileRoute("/search")({
  validateSearch: (input: Record<string, unknown>) => ({
    q: typeof input.q === "string" ? input.q.trim().slice(0, 120) : "",
  }),
  component: SearchPage,
});

function MobileSearchBar({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="sticky top-0 z-20 -mx-4 mb-4 bg-background/95 px-4 py-3 backdrop-blur-md md:hidden">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-subdued"
          aria-hidden
        />
        <input
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="What do you want to play?"
          aria-label="Search Wrldify"
          className="h-11 w-full rounded-full bg-surface-elevated pl-11 pr-10 text-sm text-white outline-none ring-white placeholder:text-subdued focus:ring-2"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange("");
              inputRef.current?.focus();
            }}
            className="absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center text-subdued hover:text-white"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function SearchPage() {
  const { q } = Route.useSearch();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(q);

  useEffect(() => {
    setDraft(q);
  }, [q]);

  // Debounce URL/API updates so typing doesn't spam requests or stutter the keyboard
  useEffect(() => {
    const trimmed = draft.trim().slice(0, 120);
    if (trimmed === q) return;
    const timer = window.setTimeout(() => {
      void navigate({
        to: "/search",
        search: { q: trimmed },
        replace: true,
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft, q, navigate]);

  const query = q.trim();
  const songs = useApi(
    query ? `search:songs:${query}` : null,
    () => getSongs({ search: query, pageSize: 40 }),
  );
  const albums = useApi(query ? "albums" : null, getAlbums);
  const { playTracks, playContext, isContextActive, isPlaying } = usePlayer();

  const matchedAlbums = useMemo(() => {
    const needle = query.toLowerCase();
    return (albums.data ?? [])
      .filter(
        (album) =>
          album.title.toLowerCase().includes(needle) ||
          album.tracks.some((track) =>
            track.name.toLowerCase().includes(needle),
          ),
      )
      .slice(0, 12);
  }, [albums.data, query]);

  const resultTracks = songs.data?.results ?? [];
  const context: PlayContext = {
    kind: "search",
    q: query,
    name: `Search: ${query}`,
    image: resultTracks[0]?.image ?? null,
  };

  const topAlbum: Album | undefined = matchedAlbums[0];

  return (
    <main className="px-4 pb-12 pt-2 sm:px-6 sm:pt-8">
      {/* Persistent single instance so the input never unmounts and closes the mobile keyboard */}
      <MobileSearchBar value={draft} onChange={setDraft} />

      {!query ? (
        <>
          <div className="mb-8 flex items-center gap-4">
            <div className="grid size-14 place-items-center rounded-full bg-primary/15 text-primary">
              <Search className="size-6" aria-hidden />
            </div>
            <div>
              <p className="text-sm uppercase tracking-[0.16em] text-subdued">
                Find your next listen
              </p>
              <h1 className="font-display text-3xl font-black">
                Browse the vault
              </h1>
            </div>
          </div>
          <h2 className="mb-4 font-display text-2xl font-bold">Categories</h2>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {CATEGORIES.map((item) => (
              <BrowseTile
                key={item.value}
                target={{ kind: "category", value: item.value }}
                title={item.label}
                color={item.color}
                image={item.cover}
              />
            ))}
          </div>
          <Shelf title="Explore eras" subtitle="Follow the sound through time">
            {ERAS.map((era) => (
              <MediaCard
                key={era.name}
                target={{ kind: "era", era: era.name }}
                image={era.cover}
                title={era.title}
                subtitle={era.short}
              />
            ))}
          </Shelf>
        </>
      ) : songs.error ? (
        <ErrorState error={songs.error} onRetry={songs.reload} />
      ) : albums.error ? (
        <ErrorState error={albums.error} onRetry={albums.reload} />
      ) : songs.loading || albums.loading ? (
        <div className="space-y-8 py-4">
          <TrackListSkeleton rows={5} />
          <CardRowSkeleton />
        </div>
      ) : (
        <div className="space-y-8">
          <div className="px-2">
            <p className="text-sm text-subdued">Search results for</p>
            <h1 className="truncate font-display text-3xl font-black sm:text-4xl">
              {query}
            </h1>
          </div>
          {!resultTracks.length && !matchedAlbums.length ? (
            <EmptyState
              title="Nothing surfaced"
              body="Try another title, era, or spelling. Search only includes public API results."
            />
          ) : (
            <>
              {topAlbum ? (
                <section className="px-2">
                  <h2 className="mb-3 font-display text-xl font-bold">
                    Top result
                  </h2>
                  <MediaCard
                    target={{ kind: "album", id: topAlbum.id }}
                    image={topAlbum.cover}
                    title={topAlbum.title}
                    subtitle={`${topAlbum.type} • ${topAlbum.releaseDate}`}
                    onPlay={() =>
                      playContext(topAlbum.tracks, {
                        kind: "album",
                        id: topAlbum.id,
                        name: topAlbum.title,
                        image: topAlbum.cover,
                      })
                    }
                    active={isContextActive({
                      kind: "album",
                      id: topAlbum.id,
                      name: topAlbum.title,
                      image: topAlbum.cover,
                    })}
                    playing={isPlaying}
                    className="w-full max-w-[220px]"
                  />
                </section>
              ) : resultTracks[0] ? (
                <section className="px-2">
                  <h2 className="mb-3 font-display text-xl font-bold">
                    Top result
                  </h2>
                  <MediaCard
                    target={{ kind: "song", id: resultTracks[0].id }}
                    image={resultTracks[0].image}
                    title={resultTracks[0].name}
                    subtitle={`Song • ${resultTracks[0].artists || "Juice WRLD"}`}
                    onPlay={() =>
                      playTracks([resultTracks[0]], 0, {
                        kind: "song",
                        id: resultTracks[0].id,
                        name: resultTracks[0].name,
                        image: resultTracks[0].image,
                      })
                    }
                    className="w-full max-w-[220px]"
                  />
                </section>
              ) : null}
              {resultTracks.length > 0 && (
                <section>
                  <h2 className="mb-2 px-2 font-display text-xl font-bold">
                    Songs
                  </h2>
                  <TrackList
                    tracks={resultTracks}
                    context={context}
                    secondary="era"
                  />
                </section>
              )}
              {matchedAlbums.length > 0 && (
                <Shelf title="Albums">
                  {matchedAlbums.map((album) => (
                    <MediaCard
                      key={album.id}
                      target={{ kind: "album", id: album.id }}
                      image={album.cover}
                      title={album.title}
                      subtitle={`${album.type} • ${album.releaseDate}`}
                      onPlay={() =>
                        playTracks(album.tracks, 0, {
                          kind: "album",
                          id: album.id,
                          name: album.title,
                          image: album.cover,
                        })
                      }
                    />
                  ))}
                </Shelf>
              )}
            </>
          )}
        </div>
      )}
    </main>
  );
}
