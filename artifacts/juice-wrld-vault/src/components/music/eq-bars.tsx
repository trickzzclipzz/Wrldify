import { cn } from "@/lib/utils";

/** Animated equalizer shown next to the currently playing track. */
export function EqBars({
  playing,
  className,
}: {
  playing: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex h-3.5 items-end gap-[2px]",
        !playing && "eq-paused",
        className,
      )}
    >
      {[0, 0.25, 0.5, 0.15].map((delay, i) => (
        <span
          key={i}
          className="eq-bar block h-full w-[3px] rounded-[1px] bg-primary"
          style={{ animationDelay: `-${delay}s` }}
        />
      ))}
    </span>
  );
}
