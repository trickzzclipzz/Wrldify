import {
  Clock3,
  Ellipsis,
  Info,
  ListPlus,
  Disc3,
  Heart,
  Play,
  Layers,
} from "lucide-react";
import { toast } from "sonner";
import { isPlayable, type Track } from "@/lib/api";
import { categoryLabel, eraMeta } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { usePlayer } from "@/player/player";
import { useLibrary, type PlayContext } from "@/player/library";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Cover } from "./cover";
import { EqBars } from "./eq-bars";
import { LikeButton } from "./like-button";
import { TargetLink } from "./target-link";

export type SecondaryColumn = "era" | "album" | "none";

interface TrackListProps {
  tracks: Track[];
  context: PlayContext;
  /** Show cover art next to titles (off for album pages, like Spotify). */
  showArt?: boolean;
  secondary?: SecondaryColumn;
  showHeader?: boolean;
  /** Number offset for paginated lists. */
  startNumber?: number;
  className?: string;
}

export function CategoryBadge({ category }: { category: string }) {
  if (category === "released") return null;
  const label =
    category === "unsurfaced"
      ? "No audio"
      : category === "recording_session"
        ? "Session"
        : "Unreleased";
  return (
    <span
      className={cn(
        "inline-flex h-4 shrink-0 items-center rounded-[2px] px-1 text-[9px] font-bold uppercase tracking-wide",
        category === "unreleased"
          ? "bg-primary/90 text-black"
          : "bg-subdued/80 text-black",
      )}
    >
      {label}
    </span>
  );
}

export function TrackList({
  tracks,
  context,
  showArt = true,
  secondary = "era",
  showHeader = true,
  startNumber = 1,
  className,
}: TrackListProps) {
  const { playTracks } = usePlayer();
  const cols =
    secondary === "none"
      ? "grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[2rem_minmax(0,1fr)_auto]"
      : "grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[2rem_minmax(0,1fr)_auto] md:grid-cols-[2rem_minmax(0,6fr)_minmax(0,4fr)_auto]";

  return (
    <div
      role="grid"
      aria-rowcount={tracks.length}
      className={cn("px-2 sm:px-4", className)}
    >
      {showHeader && (
        <div
          role="row"
          className={cn(
            "mb-2 hidden h-9 items-center gap-4 border-b border-white/10 px-4 text-sm text-subdued sm:grid",
            cols,
          )}
        >
          <span role="columnheader" className="text-right">
            #
          </span>
          <span role="columnheader">Title</span>
          {secondary !== "none" && (
            <span role="columnheader" className="hidden md:block">
              {secondary === "era" ? "Era" : "Album"}
            </span>
          )}
          <span
            role="columnheader"
            className="flex w-[7.5rem] justify-end pr-8"
          >
            <Clock3 className="size-4" aria-label="Duration" />
          </span>
        </div>
      )}
      {tracks.map((track, i) => (
        <TrackRow
          key={`${track.id}-${i}`}
          track={track}
          number={startNumber + i}
          cols={cols}
          showArt={showArt}
          secondary={secondary}
          onPlay={() => playTracks(tracks, i, context)}
        />
      ))}
    </div>
  );
}

interface TrackRowProps {
  track: Track;
  number: number;
  cols: string;
  showArt: boolean;
  secondary: SecondaryColumn;
  onPlay: () => void;
}

function TrackRow({
  track,
  number,
  cols,
  showArt,
  secondary,
  onPlay,
}: TrackRowProps) {
  const { current, isPlaying, togglePlay } = usePlayer();
  const playable = isPlayable(track);
  const active = current?.id === track.id && current.path === track.path;
  const era = eraMeta(track.era);

  const handle = () => {
    if (!playable) {
      toast("No audio has surfaced for this song yet", {
        description: "Open the song to read its credits and lyrics.",
      });
      return;
    }
    if (active) togglePlay();
    else onPlay();
  };

  return (
    <div
      role="row"
      tabIndex={0}
      onClick={handle}
      onKeyDown={(e) => {
        if (e.key === "Enter") handle();
      }}
      aria-label={`${track.name}${playable ? "" : " (no audio)"}`}
      className={cn(
        "group grid h-14 cursor-pointer select-none items-center gap-3 rounded-md px-2 text-sm outline-none transition-colors hover:bg-white/10 focus-visible:bg-white/10 sm:gap-4 sm:px-4",
        cols,
        active && "bg-white/[0.07]",
      )}
    >
      {/* # / play / equalizer */}
      <div className="relative hidden h-4 w-8 items-center justify-end text-base tabular-nums text-subdued sm:flex">
        {active && isPlaying ? (
          <>
            <EqBars playing className="group-hover:hidden" />
            <span className="hidden text-white group-hover:block">
              <PauseGlyph />
            </span>
          </>
        ) : (
          <>
            <span
              className={cn("group-hover:hidden", active && "text-primary")}
            >
              {number}
            </span>
            <Play
              aria-hidden
              className={cn(
                "hidden size-4 fill-current text-white group-hover:block",
                !playable && "opacity-40",
              )}
            />
          </>
        )}
      </div>

      {/* title */}
      <div className="flex min-w-0 items-center gap-3">
        {showArt && (
          <Cover
            image={track.image}
            size={40}
            alt=""
            className={cn("size-10 shrink-0", !playable && "opacity-50")}
          />
        )}
        <div className="min-w-0">
          <div
            className={cn(
              "truncate text-base leading-tight",
              active ? "text-primary" : "text-white",
              !playable && "text-white/50",
            )}
          >
            {track.name}
          </div>
          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-subdued">
            <CategoryBadge category={track.category} />
            <span className={cn("truncate", !playable && "opacity-60")}>
              {track.artists || "Juice WRLD"}
            </span>
          </div>
        </div>
      </div>

      {/* era / album */}
      {secondary !== "none" && (
        <div className="hidden min-w-0 truncate text-subdued md:block">
          {secondary === "era" && track.era ? (
            <TargetLink
              target={{ kind: "era", era: track.era }}
              onClick={(e) => e.stopPropagation()}
              className="hover:text-white hover:underline"
            >
              {era?.title ?? track.eraTitle ?? track.era}
            </TargetLink>
          ) : secondary === "album" && track.albumId ? (
            <TargetLink
              target={{ kind: "album", id: track.albumId }}
              onClick={(e) => e.stopPropagation()}
              className="hover:text-white hover:underline"
            >
              {track.album}
            </TargetLink>
          ) : (
            <span>{track.album ?? categoryLabel(track.category)}</span>
          )}
        </div>
      )}

      {/* like / duration / menu */}
      <div className="flex w-auto items-center justify-end gap-1 text-subdued sm:w-[7.5rem]">
        <LikeButton
          track={track}
          size="sm"
          className="hidden opacity-0 group-hover:opacity-100 focus-visible:opacity-100 sm:grid aria-pressed:opacity-100"
        />
        <span className="hidden w-11 text-right tabular-nums sm:block">
          {track.length || (playable ? "" : "—")}
        </span>
        <TrackMenu track={track} />
      </div>
    </div>
  );
}

function PauseGlyph() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 fill-current" aria-hidden>
      <rect x="3" y="2" width="3.5" height="12" rx="1" />
      <rect x="9.5" y="2" width="3.5" height="12" rx="1" />
    </svg>
  );
}

export function TrackMenu({
  track,
  className,
}: {
  track: Track;
  className?: string;
}) {
  const { addToQueue } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();
  const liked = isLiked(track.id);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`More options for ${track.name}`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        className={cn(
          "grid size-8 place-items-center rounded-full text-subdued outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 data-[state=open]:opacity-100",
          className,
        )}
      >
        <Ellipsis className="size-5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onClick={(e) => e.stopPropagation()}
        className="w-60 border-none bg-popover p-1 shadow-[0_16px_24px_rgb(0_0_0/0.3)]"
      >
        <DropdownMenuItem
          disabled={!isPlayable(track)}
          onSelect={() => addToQueue(track)}
          className="gap-3 rounded-sm px-3 py-2.5 focus:bg-white/10"
        >
          <ListPlus className="size-4" aria-hidden /> Add to queue
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => toggleLike(track)}
          className="gap-3 rounded-sm px-3 py-2.5 focus:bg-white/10"
        >
          <Heart
            className={cn("size-4", liked && "fill-primary text-primary")}
            aria-hidden
          />
          {liked ? "Remove from Liked Songs" : "Save to Liked Songs"}
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-white/10" />
        <DropdownMenuItem
          asChild
          className="gap-3 rounded-sm px-3 py-2.5 focus:bg-white/10"
        >
          <TargetLink target={{ kind: "song", id: track.id }}>
            <Info className="size-4" aria-hidden /> Credits &amp; lyrics
          </TargetLink>
        </DropdownMenuItem>
        {track.era && (
          <DropdownMenuItem
            asChild
            className="gap-3 rounded-sm px-3 py-2.5 focus:bg-white/10"
          >
            <TargetLink target={{ kind: "era", era: track.era }}>
              <Layers className="size-4" aria-hidden /> Go to era
            </TargetLink>
          </DropdownMenuItem>
        )}
        {track.albumId && (
          <DropdownMenuItem
            asChild
            className="gap-3 rounded-sm px-3 py-2.5 focus:bg-white/10"
          >
            <TargetLink target={{ kind: "album", id: track.albumId }}>
              <Disc3 className="size-4" aria-hidden /> Go to album
            </TargetLink>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
