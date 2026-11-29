import { Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from "lucide-react";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePlaybackTime, usePlayer } from "@/player/player";
import { Slider } from "@/components/music/slider";
import { useState } from "react";

function ToggleDot({ on }: { on: boolean }) {
  return on ? (
    <span className="absolute -bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-primary" />
  ) : null;
}

/** Shuffle / prev / play / next / repeat. */
export function TransportButtons({ size = "md" }: { size?: "md" | "lg" }) {
  const {
    isPlaying,
    togglePlay,
    next,
    prev,
    shuffle,
    toggleShuffle,
    repeat,
    cycleRepeat,
    current,
  } = usePlayer();
  const big = size === "lg";
  const iconCls = big ? "size-7" : "size-4";
  const btn =
    "relative grid place-items-center text-subdued transition-colors hover:text-white disabled:opacity-40 disabled:hover:text-subdued";
  return (
    <div
      className={cn(
        "flex items-center",
        big ? "w-full justify-between" : "gap-4",
      )}
    >
      <button
        type="button"
        onClick={toggleShuffle}
        aria-label={shuffle ? "Disable shuffle" : "Enable shuffle"}
        aria-pressed={shuffle}
        className={cn(
          btn,
          "size-8",
          shuffle && "text-primary hover:text-primary-hover",
        )}
      >
        <Shuffle className={iconCls} aria-hidden />
        <ToggleDot on={shuffle} />
      </button>
      <button
        type="button"
        onClick={prev}
        disabled={!current}
        aria-label="Previous"
        className={cn(btn, "size-8", big && "text-white")}
      >
        <SkipBack
          className={cn(big ? "size-9" : "size-5", "fill-current")}
          aria-hidden
        />
      </button>
      <button
        type="button"
        onClick={togglePlay}
        disabled={!current}
        aria-label={isPlaying ? "Pause" : "Play"}
        className={cn(
          "grid place-items-center rounded-full bg-white text-black transition-transform hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100",
          big ? "size-16" : "size-8",
        )}
      >
        {isPlaying ? (
          <svg
            viewBox="0 0 16 16"
            className={big ? "size-7" : "size-4"}
            aria-hidden
          >
            <rect
              x="3"
              y="2"
              width="3.5"
              height="12"
              rx="1"
              fill="currentColor"
            />
            <rect
              x="9.5"
              y="2"
              width="3.5"
              height="12"
              rx="1"
              fill="currentColor"
            />
          </svg>
        ) : (
          <svg
            viewBox="0 0 16 16"
            className={cn(big ? "size-7" : "size-4", "translate-x-[1px]")}
            aria-hidden
          >
            <path
              d="M4 2.5v11a.5.5 0 0 0 .76.43l9-5.5a.5.5 0 0 0 0-.86l-9-5.5A.5.5 0 0 0 4 2.5Z"
              fill="currentColor"
            />
          </svg>
        )}
      </button>
      <button
        type="button"
        onClick={next}
        disabled={!current}
        aria-label="Next"
        className={cn(btn, "size-8", big && "text-white")}
      >
        <SkipForward
          className={cn(big ? "size-9" : "size-5", "fill-current")}
          aria-hidden
        />
      </button>
      <button
        type="button"
        onClick={cycleRepeat}
        aria-label={
          repeat === "off"
            ? "Enable repeat"
            : repeat === "all"
              ? "Enable repeat one"
              : "Disable repeat"
        }
        className={cn(
          btn,
          "size-8",
          repeat !== "off" && "text-primary hover:text-primary-hover",
        )}
      >
        {repeat === "one" ? (
          <Repeat1 className={iconCls} aria-hidden />
        ) : (
          <Repeat className={iconCls} aria-hidden />
        )}
        <ToggleDot on={repeat !== "off"} />
      </button>
    </div>
  );
}

/** Scrubber with elapsed / total time. */
export function ProgressBar({
  layout = "inline",
}: {
  layout?: "inline" | "stacked";
}) {
  const { seek, current } = usePlayer();
  const { currentTime, duration } = usePlaybackTime();
  const [scrub, setScrub] = useState<number | null>(null);
  const shown = scrub ?? currentTime;
  const slider = (
    <Slider
      value={currentTime}
      max={current ? duration : 0}
      onScrub={setScrub}
      onCommit={seek}
      step={5}
      label="Seek"
      valueText={`${formatTime(shown)} of ${formatTime(duration)}`}
      className="flex-1"
    />
  );
  if (layout === "stacked") {
    return (
      <div>
        {slider}
        <div className="mt-1 flex justify-between text-xs tabular-nums text-subdued">
          <span>{formatTime(shown)}</span>
          <span>{current ? formatTime(duration) : "0:00"}</span>
        </div>
      </div>
    );
  }
  return (
    <div className="flex w-full items-center gap-2 text-xs tabular-nums text-subdued">
      <span className="w-10 text-right">{formatTime(shown)}</span>
      {slider}
      <span className="w-10">{current ? formatTime(duration) : "0:00"}</span>
    </div>
  );
}
