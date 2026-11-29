import { useMemo, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import {
  Heart,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Volume2,
  X,
} from "lucide-react";
import { getAlbums, getEras, getStats, type Album } from "@/lib/api";
import { ERAS, type EraMeta } from "@/lib/catalog";
import { year } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useApi } from "@/hooks/use-api";
import { contextKey, useLibrary, type PlayContext } from "@/player/library";
import { usePlayer } from "@/player/player";
import { Cover } from "@/components/music/cover";
import { TargetLink, type Target } from "@/components/music/target-link";
import { Skeleton } from "@/components/ui/skeleton";
import { useUi } from "./ui-state";

type Filter = "all" | "albums" | "eras";

export function LikedArt({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "grid aspect-square place-items-center rounded-[4px] bg-gradient-to-br from-[#4b1fb8] via-[#8a4dff] to-[#d7c4ff]",
        className,
      )}
    >
      <Heart className="size-[42%] fill-white text-white" />
    </div>
  );
}

interface Item {
  key: string;
  target: Target;
  title: string;
  subtitle: string;
  image: string | null;
  context: PlayContext;
  liked?: boolean;
}

/** Albums, eras and Liked Songs, as Spotify's "Your Library" list. */
export function LibraryList({ collapsed = false }: { collapsed?: boolean }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const albums = useApi("albums", getAlbums);
  const eras = useApi("eras", getEras);
  const stats = useApi("stats", getStats);
  const { liked } = useLibrary();
  const { context, isPlaying } = usePlayer();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const items = useMemo<Item[]>(() => {
    const list: Item[] = [];
    if (filter === "all") {
      list.push({
        key: "liked",
        target: { kind: "liked" },
        title: "Liked Songs",
        subtitle: `Playlist • ${liked.length} song${liked.length === 1 ? "" : "s"}`,
        image: null,
        liked: true,
        context: { kind: "liked", name: "Liked Songs", image: null },
      });
    }
    if (filter !== "eras") {
      for (const a of albums.data ?? []) list.push(albumItem(a));
    }
    if (filter !== "albums") {
      const counts = stats.data?.eraStats;
      const known = new Set(
        eras.data?.map((e) => e.name) ?? ERAS.map((e) => e.name),
      );
      for (const e of ERAS) {
        if (!known.has(e.name)) continue;
        if (counts && !counts[e.name]) continue;
        list.push(eraItem(e, counts?.[e.name]));
      }
    }
    const q = query.trim().toLowerCase();
    return q ? list.filter((i) => i.title.toLowerCase().includes(q)) : list;
  }, [filter, albums.data, eras.data, stats.data, liked.length, query]);

  const isActiveCtx = (ctx: PlayContext) =>
    context !== null && contextKey(context) === contextKey(ctx);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!collapsed && (
        <div className="flex items-center gap-2 px-4 pb-2">
          {(["all", "albums", "eras"] as const).map((f) =>
            f === "all" && filter === "all" ? null : (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(filter === f ? "all" : f)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm transition-colors",
                  filter === f
                    ? "bg-white text-black"
                    : "bg-surface-highlight text-white hover:bg-surface-press",
                )}
              >
                {f === "all" ? (
                  <X className="size-4" aria-label="Clear filter" />
                ) : f === "albums" ? (
                  "Albums"
                ) : (
                  "Eras"
                )}
              </button>
            ),
          )}
        </div>
      )}
      {!collapsed && (
        <div className="flex items-center justify-between px-4 pb-1">
          {searching ? (
            <div className="relative flex-1">
              <Search
                className="absolute left-2 top-1/2 size-4 -translate-y-1/2 text-subdued"
                aria-hidden
              />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onBlur={() => !query && setSearching(false)}
                placeholder="Search in Your Library"
                aria-label="Search in Your Library"
                className="h-8 w-full rounded-[4px] bg-surface-highlight pl-8 pr-2 text-sm outline-none placeholder:text-subdued"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSearching(true)}
              aria-label="Search in Your Library"
              className="grid size-8 place-items-center rounded-full text-subdued hover:bg-surface-highlight hover:text-white"
            >
              <Search className="size-4" aria-hidden />
            </button>
          )}
          <span className="pl-2 text-sm text-subdued">Recents</span>
        </div>
      )}
      <ul
        className={cn(
          "scroll-area min-h-0 flex-1 overflow-y-auto pb-2",
          collapsed ? "px-1" : "px-2",
        )}
      >
        {albums.loading && !albums.data
          ? Array.from({ length: 8 }).map((_, i) => (
              <li key={i} className="flex items-center gap-3 p-2">
                <Skeleton className="size-12 shrink-0 rounded-[4px] bg-surface-highlight" />
                {!collapsed && (
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-3/4 bg-surface-highlight" />
                    <Skeleton className="h-3 w-1/2 bg-surface-highlight" />
                  </div>
                )}
              </li>
            ))
          : items.map((item) => {
              const href = targetPath(item.target);
              const selected = pathname === href;
              const playingHere = isActiveCtx(item.context);
              return (
                <li key={item.key}>
                  <TargetLink
                    target={item.target}
                    title={item.title}
                    className={cn(
                      "flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-surface-highlight",
                      selected && "bg-surface-press hover:bg-surface-press",
                      collapsed && "justify-center",
                    )}
                  >
                    {item.liked ? (
                      <LikedArt className="size-12 shrink-0" />
                    ) : (
                      <Cover
                        image={item.image}
                        size={48}
                        alt=""
                        className="size-12 shrink-0"
                      />
                    )}
                    {!collapsed && (
                      <div className="min-w-0 flex-1">
                        <div
                          className={cn(
                            "truncate",
                            playingHere ? "text-primary" : "text-white",
                          )}
                        >
                          {item.title}
                        </div>
                        <div className="truncate text-sm text-subdued">
                          {item.subtitle}
                        </div>
                      </div>
                    )}
                    {!collapsed && playingHere && isPlaying && (
                      <Volume2
                        className="size-4 shrink-0 text-primary"
                        aria-label="Now playing"
                      />
                    )}
                  </TargetLink>
                </li>
              );
            })}
      </ul>
    </div>
  );
}

function albumItem(a: Album): Item {
  return {
    key: `album-${a.id}`,
    target: { kind: "album", id: a.id },
    title: a.title,
    subtitle: `${a.type} • ${year(a.releaseDate)}`,
    image: a.cover,
    context: { kind: "album", id: a.id, name: a.title, image: a.cover },
  };
}

function eraItem(e: EraMeta, count?: number): Item {
  return {
    key: `era-${e.name}`,
    target: { kind: "era", era: e.name },
    title: e.title,
    subtitle: `Era${count ? ` • ${count} songs` : ""}`,
    image: e.cover,
    context: { kind: "era", era: e.name, name: e.title, image: e.cover },
  };
}

function targetPath(t: Target) {
  switch (t.kind) {
    case "album":
      return `/album/${t.id}`;
    case "era":
      return `/era/${encodeURIComponent(t.era)}`;
    case "liked":
      return "/collection/tracks";
    default:
      return "";
  }
}

/** Desktop left panel. */
export function Sidebar() {
  const { sidebarCollapsed, setSidebarCollapsed } = useUi();
  return (
    <aside
      aria-label="Your Library"
      className={cn(
        "flex min-h-0 flex-col rounded-lg bg-surface",
        sidebarCollapsed ? "w-[72px]" : "w-[300px] xl:w-[340px]",
      )}
    >
      <div
        className={cn(
          "flex h-16 shrink-0 items-center px-4",
          sidebarCollapsed ? "justify-center px-0" : "justify-between",
        )}
      >
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          aria-label={
            sidebarCollapsed ? "Open Your Library" : "Collapse Your Library"
          }
          className="group flex items-center gap-3 font-bold text-subdued transition-colors hover:text-white"
        >
          <Library className="size-6 group-hover:hidden" aria-hidden />
          {sidebarCollapsed ? (
            <PanelLeftOpen
              className="hidden size-6 group-hover:block"
              aria-hidden
            />
          ) : (
            <PanelLeftClose
              className="hidden size-6 group-hover:block"
              aria-hidden
            />
          )}
          {!sidebarCollapsed && <span>Your Library</span>}
        </button>
      </div>
      <LibraryList collapsed={sidebarCollapsed} />
    </aside>
  );
}
