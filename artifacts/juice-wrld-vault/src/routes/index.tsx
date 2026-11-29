import { WrldifyAccountButton } from "@/components/layout/wrldify-account";
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  getAlbums,
  getSongs,
  getStats,
  type Album,
  type Track,
} from "@/lib/api";
import {
  CATEGORIES,
  ERAS,
  POPULAR_TITLES,
  QUICK_PICK_ALBUMS,
  baseTitle,
  eraMeta,
} from "@/lib/catalog";
import { formatNumber, greeting, year } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useApi } from "@/hooks/use-api";
import { useDominantColor } from "@/hooks/use-dominant-color";
import { useLibrary, type PlayContext } from "@/player/library";
import { usePlayer } from "@/player/player";
import { useRemotePlay } from "@/player/use-remote-play";
import { Cover } from "@/components/music/cover";
import { MediaCard } from "@/components/music/media-card";
import { PlayButton } from "@/components/music/play-button";
import { Shelf } from "@/components/music/shelf";
import { BrowseTile } from "@/components/music/browse-tile";
import { TrackList } from "@/components/music/track-list";
import {
  CardRowSkeleton,
  ErrorState,
  TrackListSkeleton,
} from "@/components/music/states";
import { TargetLink, contextTarget } from "@/components/music/target-link";
import { LikedArt } from "@/components/layout/sidebar";
import { VaultWordmark } from "@/components/layout/logo";

export const Route = createFileRoute("/")({
  component: Home,
});

function albumCtx(a: Album): PlayContext {
  return { kind: "album", id: a.id, name: a.title, image: a.cover };
}

function findPopular(albums: Album[]): Track[] {
  // Prefer studio albums (oldest first) so originals win over deluxe re-issues.
  const ordered = [...albums].sort((a, b) => {
    const rank = (x: Album) => (x.type === "Album" ? 0 : 1);
    return rank(a) - rank(b) || a.releaseDate.localeCompare(b.releaseDate);
  });
  const picks: Track[] = [];
  for (const title of POPULAR_TITLES) {
    const want = title.toLowerCase();
    for (const album of ordered) {
      const hit = album.tracks.find(
        (t) => t.path && baseTitle(t.name) === want,
      );
      if (hit) {
        picks.push(hit);
        break;
      }
    }
  }
  return picks;
}

function Home() {
  const albums = useApi("albums", getAlbums);
  const stats = useApi("stats", getStats);
  const { liked, recents, hydrated } = useLibrary();
  const { playContext, isContextActive, isPlaying, playTracks, current } =
    usePlayer();
  const { playEra, playCategory } = useRemotePlay();
  const [hoverImage, setHoverImage] = useState<string | null>(null);
  const [hello] = useState(greeting);
  const [showAllPopular, setShowAllPopular] = useState(false);
  const [freshPage, setFreshPage] = useState(
    () => 1 + Math.floor(Math.random() * 70),
  );

  const fresh = useApi(freshPage ? `fresh:${freshPage}` : null, () =>
    getSongs({ category: "unreleased", page: freshPage ?? 1, pageSize: 20 }),
  );

  const byId = useMemo(
    () => new Map((albums.data ?? []).map((a) => [a.id, a])),
    [albums.data],
  );
  const quickPicks = QUICK_PICK_ALBUMS.map((id) => byId.get(id)).filter(
    Boolean,
  ) as Album[];
  const studio = (albums.data ?? []).filter((a) => a.type === "Album");
  const eps = (albums.data ?? []).filter((a) => a.type !== "Album");
  const popular = useMemo(() => findPopular(albums.data ?? []), [albums.data]);
  const eraCounts = stats.data?.eraStats;
  const eras = ERAS.filter((e) => !eraCounts || eraCounts[e.name]);
  const freshTracks = (fresh.data?.results ?? []).filter((t) => t.path);

  const headerColor = useDominantColor(
    hoverImage ?? quickPicks[0]?.cover ?? "/assets/gbgr.webp",
  );
  const popularCtx: PlayContext = {
    kind: "popular",
    name: "Popular",
    image: popular[0]?.image ?? null,
  };
  const freshCtx: PlayContext = {
    kind: "radio",
    name: "Fresh from the vault",
    image: freshTracks[0]?.image ?? null,
  };

  return (
    <div className="pb-12">
      {/* tinted greeting header */}
      <div
        className="pb-4 transition-[background-color] duration-700 motion-reduce:transition-none"
        style={{
          background: `linear-gradient(180deg, color-mix(in srgb, ${headerColor} 70%, #121212) 0%, #121212 100%)`,
        }}
      >
        <div className="flex items-center justify-between px-4 pt-4 sm:px-6 md:hidden">
          <div className="flex w-full items-center justify-between"><VaultWordmark /><WrldifyAccountButton /></div>
        </div>
        <div className="flex flex-wrap gap-2 px-4 pt-4 sm:px-6">
          <span className="rounded-full bg-white px-3 py-1.5 text-sm font-medium text-black">
            All
          </span>
          {CATEGORIES.map((c) => (
            <Link
              key={c.value}
              to="/category/$category"
              params={{ category: c.value }}
              className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-white/20"
            >
              {c.label}
            </Link>
          ))}
        </div>
        <h1 className="px-4 pb-4 pt-6 font-display text-3xl font-bold tracking-tight sm:px-6">
          {hello}
        </h1>

        {/* quick picks */}
        <div className="grid grid-cols-2 gap-2 px-4 sm:px-6 lg:grid-cols-4">
          <QuickPick
            title="Liked Songs"
            art={<LikedArt className="size-full rounded-none" />}
            to={
              <TargetLink
                target={{ kind: "liked" }}
                className="absolute inset-0"
                aria-label="Liked Songs"
              >
                <span className="sr-only">Liked Songs</span>
              </TargetLink>
            }
            onHover={() => setHoverImage(null)}
            onPlay={
              liked.length
                ? () =>
                    playContext(liked, {
                      kind: "liked",
                      name: "Liked Songs",
                      image: null,
                    })
                : undefined
            }
            playing={
              isContextActive({
                kind: "liked",
                name: "Liked Songs",
                image: null,
              }) && isPlaying
            }
          />
          {albums.loading && !albums.data
            ? Array.from({ length: 7 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-[4px] bg-white/10 sm:h-16"
                />
              ))
            : quickPicks.map((a) => (
                <QuickPick
                  key={a.id}
                  title={a.title}
                  art={
                    <Cover
                      image={a.cover}
                      size={64}
                      alt=""
                      rounded="none"
                      className="size-full"
                    />
                  }
                  to={
                    <TargetLink
                      target={{ kind: "album", id: a.id }}
                      className="absolute inset-0"
                      aria-label={a.title}
                    >
                      <span className="sr-only">{a.title}</span>
                    </TargetLink>
                  }
                  onHover={() => setHoverImage(a.cover)}
                  onPlay={() => playContext(a.tracks, albumCtx(a))}
                  playing={isContextActive(albumCtx(a)) && isPlaying}
                />
              ))}
          {!albums.loading && (
            <QuickPick
              title="Outsiders"
              art={
                <Cover
                  image="/assets/outsiderz.webp"
                  size={64}
                  alt=""
                  rounded="none"
                  className="size-full"
                />
              }
              to={
                <TargetLink
                  target={{ kind: "era", era: "OUT" }}
                  className="absolute inset-0"
                  aria-label="Outsiders era"
                >
                  <span className="sr-only">Outsiders era</span>
                </TargetLink>
              }
              onHover={() => setHoverImage("/assets/outsiderz.webp")}
              onPlay={() => void playEra("OUT")}
              playing={
                isContextActive({
                  kind: "era",
                  era: "OUT",
                  name: "",
                  image: null,
                }) && isPlaying
              }
            />
          )}
        </div>
      </div>

      {albums.error && (
        <ErrorState error={albums.error} onRetry={albums.reload} />
      )}

      <div className="mt-6 space-y-10">
        {/* artist banner + popular */}
        <section aria-labelledby="popular-heading">
          <div className="relative mx-4 overflow-hidden rounded-xl sm:mx-6">
            <div className="absolute inset-0 grid grid-cols-6 opacity-40 blur-[2px]">
              {quickPicks
                .concat(eps.slice(0, 6))
                .slice(0, 12)
                .map((a, index) => (
                  <Cover
                    key={`${a.id}-${index}`}
                    image={a.cover}
                    size={120}
                    alt=""
                    rounded="none"
                    className="size-full"
                  />
                ))}
            </div>
            <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-black/20" />
            <div className="relative flex flex-col gap-3 p-6 sm:p-8">
              <div className="flex items-center gap-2 text-sm font-medium">
                <svg
                  viewBox="0 0 24 24"
                  className="size-6 text-[#3d91f4]"
                  aria-hidden
                >
                  <path
                    fill="currentColor"
                    d="M10.81 1.55a1.7 1.7 0 0 1 2.38 0l1.59 1.53 2.2-.25a1.7 1.7 0 0 1 1.88 1.47l.27 2.2 1.86 1.2a1.7 1.7 0 0 1 .54 2.32l-1.15 1.88.72 2.1a1.7 1.7 0 0 1-1.05 2.15l-2.1.74-.73 2.09a1.7 1.7 0 0 1-2.14 1.06l-2.1-.72-1.87 1.17a1.7 1.7 0 0 1-2.33-.53l-1.2-1.87-2.2-.26a1.7 1.7 0 0 1-1.48-1.87l.24-2.2-1.54-1.6a1.7 1.7 0 0 1 0-2.38l1.54-1.59-.24-2.2a1.7 1.7 0 0 1 1.48-1.87l2.2-.26 1.2-1.87Z"
                  />
                  <path
                    fill="#fff"
                    d="m10.6 15.1-3-3 1.4-1.4 1.6 1.6 4.4-4.4 1.4 1.4z"
                  />
                </svg>
                Verified vault
              </div>
              <h2
                id="popular-heading"
                className="font-display text-5xl font-black tracking-[-0.04em] sm:text-7xl"
              >
                Juice WRLD
              </h2>
              <p className="text-sm text-white/80 sm:text-base">
                {stats.data
                  ? `${formatNumber(stats.data.totalSongs)} songs in the vault • ${formatNumber(stats.data.categoryStats.unreleased ?? 0)} unreleased`
                  : "Every era, every leak, every session."}{" "}
                • 999 forever
              </p>
              <div className="mt-2 flex items-center gap-4">
                <PlayButton
                  playing={isContextActive(popularCtx) && isPlaying}
                  onClick={() => playContext(popular, popularCtx)}
                  label="Play popular songs"
                />
                <button
                  type="button"
                  onClick={() =>
                    playTracks(popular, -1, popularCtx, { shuffle: true })
                  }
                  className="rounded-full border border-white/50 px-4 py-1.5 text-sm font-bold transition hover:scale-105 hover:border-white"
                >
                  Shuffle
                </button>
              </div>
            </div>
          </div>
          <h2 className="px-4 pb-2 pt-6 font-display text-2xl font-bold sm:px-6">
            Popular
          </h2>
          {albums.loading && !albums.data ? (
            <TrackListSkeleton rows={5} />
          ) : (
            <>
              <TrackList
                tracks={showAllPopular ? popular : popular.slice(0, 5)}
                context={popularCtx}
                secondary="album"
                showHeader={false}
              />
              {popular.length > 5 && (
                <button
                  type="button"
                  onClick={() => setShowAllPopular((v) => !v)}
                  className="mx-4 mt-2 px-4 text-sm font-bold text-subdued hover:text-white sm:mx-6"
                >
                  {showAllPopular ? "Show less" : "See more"}
                </button>
              )}
            </>
          )}
        </section>

        {hydrated && recents.length > 0 && (
          <Shelf title="Jump back in">
            {recents.slice(0, 10).map((ctx) => (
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
                art={
                  ctx.kind === "liked" ? (
                    <LikedArt className="w-full rounded-md" />
                  ) : undefined
                }
              />
            ))}
          </Shelf>
        )}

        <Shelf title="Albums" subtitle="Discography">
          {albums.loading && !albums.data ? (
            <CardRowSkeleton />
          ) : (
            studio.map((a) => (
              <MediaCard
                key={a.id}
                target={{ kind: "album", id: a.id }}
                image={a.cover}
                title={a.title}
                subtitle={`${year(a.releaseDate)} • Album`}
                onPlay={() => playContext(a.tracks, albumCtx(a))}
                active={isContextActive(albumCtx(a))}
                playing={isPlaying}
              />
            ))
          )}
        </Shelf>

        <Shelf
          title="Eras of the vault"
          subtitle="From SoundCloud to posthumous"
        >
          {eras.map((e) => {
            const ctx: PlayContext = {
              kind: "era",
              era: e.name,
              name: e.title,
              image: e.cover,
            };
            return (
              <MediaCard
                key={e.name}
                target={{ kind: "era", era: e.name }}
                image={e.cover}
                title={e.title}
                subtitle={
                  eraCounts?.[e.name]
                    ? `${formatNumber(eraCounts[e.name])} songs`
                    : "Era"
                }
                onPlay={() => void playEra(e.name)}
                active={isContextActive(ctx)}
                playing={isPlaying}
              />
            );
          })}
        </Shelf>

        <Shelf
          title="Fresh from the vault"
          subtitle="Random unreleased picks"
          action={
            <button
              type="button"
              onClick={() => setFreshPage(1 + Math.floor(Math.random() * 70))}
              className="text-sm font-bold text-subdued hover:text-white hover:underline"
            >
              Shuffle picks
            </button>
          }
        >
          {fresh.loading || !fresh.data ? (
            <CardRowSkeleton />
          ) : (
            freshTracks.map((t, i) => (
              <MediaCard
                key={t.id}
                target={{ kind: "song", id: t.id }}
                image={t.image}
                title={t.name}
                subtitle={eraMeta(t.era)?.title ?? t.eraTitle}
                onPlay={() => playTracks(freshTracks, i, freshCtx)}
                active={isContextActive(freshCtx) && current?.id === t.id}
                playing={isPlaying}
              />
            ))
          )}
        </Shelf>

        <Shelf title="Singles, EPs & mixtapes">
          {albums.loading && !albums.data ? (
            <CardRowSkeleton />
          ) : (
            eps.map((a) => (
              <MediaCard
                key={a.id}
                target={{ kind: "album", id: a.id }}
                image={a.cover}
                title={a.title}
                subtitle={`${year(a.releaseDate)} • ${a.type}`}
                onPlay={() => playContext(a.tracks, albumCtx(a))}
                active={isContextActive(albumCtx(a))}
                playing={isPlaying}
              />
            ))
          )}
        </Shelf>

        <section className="px-4 sm:px-6" aria-labelledby="browse-heading">
          <h2
            id="browse-heading"
            className="mb-4 font-display text-2xl font-bold"
          >
            Browse the vault
          </h2>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {CATEGORIES.map((c) => (
              <div key={c.value} className="group relative">
                <BrowseTile
                  target={{ kind: "category", value: c.value }}
                  title={c.label}
                  color={c.color}
                  image={c.cover}
                />
                {c.value !== "unsurfaced" && (
                  <button
                    type="button"
                    onClick={() => void playCategory(c.value)}
                    aria-label={`Play ${c.label}`}
                    className="absolute bottom-3 left-3 z-10 hidden rounded-full bg-black/60 px-3 py-1 text-xs font-bold opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100 sm:block"
                  >
                    ▶ Play
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function QuickPick({
  title,
  art,
  to,
  onPlay,
  onHover,
  playing,
}: {
  title: string;
  art: React.ReactNode;
  to: React.ReactNode;
  onPlay?: () => void;
  onHover: () => void;
  playing: boolean;
}) {
  return (
    <div
      onMouseEnter={onHover}
      className="group relative flex h-14 items-center overflow-hidden rounded-[4px] bg-white/10 transition-colors hover:bg-white/20 sm:h-16"
    >
      <div className="size-14 shrink-0 shadow-[0_8px_24px_rgb(0_0_0/0.5)] sm:size-16">
        {art}
      </div>
      <span className="line-clamp-2 flex-1 px-3 text-xs font-bold sm:text-sm">
        {title}
      </span>
      {to}
      {onPlay && (
        <PlayButton
          size="sm"
          playing={playing}
          onClick={(e) => {
            e.stopPropagation();
            onPlay();
          }}
          label={`${playing ? "Pause" : "Play"} ${title}`}
          className={cn(
            "relative z-10 mr-2 hidden opacity-0 shadow-[0_8px_8px_rgb(0_0_0/0.3)] transition-opacity group-hover:opacity-100 focus-visible:opacity-100 sm:grid",
            playing && "opacity-100",
          )}
        />
      )}
    </div>
  );
}
