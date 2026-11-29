import { Link, useRouterState } from "@tanstack/react-router";
import {
  ListMusic,
  MicVocal,
  PanelRight,
  Volume,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { eraMeta } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { usePlayer } from "@/player/player";
import { Cover } from "@/components/music/cover";
import { LikeButton } from "@/components/music/like-button";
import { Slider } from "@/components/music/slider";
import { TargetLink } from "@/components/music/target-link";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ProgressBar, TransportButtons } from "./transport";
import { useUi } from "./ui-state";

function IconToggle({
  label,
  active,
  onClick,
  children,
  disabled,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-pressed={active}
          onClick={onClick}
          disabled={disabled}
          className={cn(
            "relative grid size-8 place-items-center text-subdued transition-colors hover:text-white disabled:opacity-40",
            active && "text-primary hover:text-primary-hover",
          )}
        >
          {children}
          {active && (
            <span className="absolute bottom-0 size-1 rounded-full bg-primary" />
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** Desktop bottom bar: now playing, transport, extras. */
export function PlayerBar() {
  const { current, volume, muted, setVolume, toggleMute } = usePlayer();
  const { panel, togglePanel } = useUi();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const onLyrics = pathname === "/lyrics";
  const VolIcon =
    muted || volume === 0
      ? VolumeX
      : volume < 0.33
        ? Volume
        : volume < 0.66
          ? Volume1
          : Volume2;
  const era = eraMeta(current?.era);

  return (
    <div className="grid h-[72px] shrink-0 grid-cols-[minmax(180px,1fr)_minmax(320px,2fr)_minmax(180px,1fr)] items-center gap-2 px-2">
      {/* now playing */}
      <div className="flex min-w-0 items-center gap-3">
        {current ? (
          <>
            <button
              type="button"
              onClick={() => togglePanel("nowplaying")}
              aria-label="Toggle Now Playing view"
              className="shrink-0"
            >
              <Cover
                image={current.image}
                size={56}
                alt=""
                className="size-14"
              />
            </button>
            <div className="min-w-0">
              <TargetLink
                target={{ kind: "song", id: current.id }}
                className="block truncate text-sm text-white hover:underline"
              >
                {current.name}
              </TargetLink>
              <div className="truncate text-xs text-subdued">
                {current.era ? (
                  <TargetLink
                    target={{ kind: "era", era: current.era }}
                    className="hover:text-white hover:underline"
                  >
                    {current.artists || "Juice WRLD"} •{" "}
                    {era?.short ?? current.era}
                  </TargetLink>
                ) : current.albumId ? (
                  <TargetLink
                    target={{ kind: "album", id: current.albumId }}
                    className="hover:text-white hover:underline"
                  >
                    Juice WRLD • {current.album}
                  </TargetLink>
                ) : (
                  "Juice WRLD"
                )}
              </div>
            </div>
            <LikeButton track={current} className="shrink-0" />
          </>
        ) : (
          <div className="text-sm text-subdued">
            Pick a song to start listening
          </div>
        )}
      </div>

      {/* transport */}
      <div className="mx-auto flex w-full max-w-[722px] flex-col items-center gap-1">
        <TransportButtons />
        <ProgressBar />
      </div>

      {/* extras */}
      <div className="flex items-center justify-end gap-1">
        <IconToggle
          label="Now playing view"
          active={panel === "nowplaying"}
          onClick={() => togglePanel("nowplaying")}
        >
          <PanelRight className="size-4" aria-hidden />
        </IconToggle>
        <Tooltip>
          <TooltipTrigger asChild>
            {onLyrics ? (
              <button
                type="button"
                aria-label="Close lyrics"
                aria-pressed
                onClick={() => window.history.back()}
                className="relative grid size-8 place-items-center text-primary"
              >
                <MicVocal className="size-4" aria-hidden />
                <span className="absolute bottom-0 size-1 rounded-full bg-primary" />
              </button>
            ) : (
              <Link
                to="/lyrics"
                aria-label="Lyrics"
                className={cn(
                  "grid size-8 place-items-center text-subdued hover:text-white",
                  !current && "pointer-events-none opacity-40",
                )}
              >
                <MicVocal className="size-4" aria-hidden />
              </Link>
            )}
          </TooltipTrigger>
          <TooltipContent>Lyrics</TooltipContent>
        </Tooltip>
        <IconToggle
          label="Queue"
          active={panel === "queue"}
          onClick={() => togglePanel("queue")}
        >
          <ListMusic className="size-4" aria-hidden />
        </IconToggle>
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? "Unmute" : "Mute"}
          className="grid size-8 place-items-center text-subdued hover:text-white"
        >
          <VolIcon className="size-4" aria-hidden />
        </button>
        <Slider
          value={muted ? 0 : volume}
          max={1}
          step={0.05}
          onScrub={(v) => v !== null && setVolume(v)}
          onCommit={setVolume}
          label="Volume"
          valueText={`${Math.round((muted ? 0 : volume) * 100)}%`}
          className="w-24"
        />
      </div>
    </div>
  );
}
