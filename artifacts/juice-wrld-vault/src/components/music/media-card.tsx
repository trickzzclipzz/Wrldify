import { cn } from "@/lib/utils";
import { Cover } from "./cover";
import { PlayButton } from "./play-button";
import { TargetLink, type Target } from "./target-link";

interface MediaCardProps {
  target: Target;
  image: string | null | undefined;
  title: string;
  subtitle?: React.ReactNode;
  /** When provided, a hover play button appears over the artwork. */
  onPlay?: () => void;
  active?: boolean;
  playing?: boolean;
  round?: boolean;
  art?: React.ReactNode;
  className?: string;
}

/** Spotify-style shelf card: artwork, title, subtitle and a hover play button. */
export function MediaCard({
  target,
  image,
  title,
  subtitle,
  onPlay,
  active,
  playing,
  round,
  art,
  className,
}: MediaCardProps) {
  return (
    <div
      className={cn(
        "group relative w-[156px] shrink-0 rounded-md p-2 transition-colors hover:bg-surface-highlight sm:w-[184px] sm:p-3",
        className,
      )}
    >
      <div className="relative mb-2 sm:mb-3">
        {art ?? (
          <Cover
            image={image}
            size={184}
            alt=""
            rounded={round ? "full" : "md"}
            className="w-full shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
          />
        )}
        {onPlay && (
          <div
            className={cn(
              "absolute bottom-2 right-2 translate-y-2 opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 motion-reduce:transition-none",
              active && playing && "translate-y-0 opacity-100",
            )}
          >
            <PlayButton
              size="md"
              playing={Boolean(active && playing)}
              label={`${active && playing ? "Pause" : "Play"} ${title}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onPlay();
              }}
              className="relative z-10"
            />
          </div>
        )}
      </div>
      <TargetLink
        target={target}
        className="block truncate font-bold text-white after:absolute after:inset-0 after:content-['']"
        title={title}
      >
        {title}
      </TargetLink>
      {subtitle && (
        <div className="mt-1 line-clamp-2 text-sm text-subdued">{subtitle}</div>
      )}
    </div>
  );
}
