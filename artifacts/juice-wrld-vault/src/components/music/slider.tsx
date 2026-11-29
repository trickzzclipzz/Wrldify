import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface SliderProps {
  value: number;
  max: number;
  onCommit: (value: number) => void;
  /** Called continuously while dragging (optional live preview). */
  onScrub?: (value: number | null) => void;
  label: string;
  valueText?: string;
  className?: string;
  step?: number;
}

/** Spotify-style progress/volume bar: white fill, violet + knob on hover. */
export function Slider({
  value,
  max,
  onCommit,
  onScrub,
  label,
  valueText,
  className,
  step,
}: SliderProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const shown = drag ?? value;
  const pct = max > 0 ? Math.min(100, Math.max(0, (shown / max) * 100)) : 0;

  const valueAt = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    const x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return x * max;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (max <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const v = valueAt(e.clientX);
    setDrag(v);
    onScrub?.(v);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag === null) return;
    const v = valueAt(e.clientX);
    setDrag(v);
    onScrub?.(v);
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag === null) return;
    const v = valueAt(e.clientX);
    setDrag(null);
    onScrub?.(null);
    onCommit(v);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const inc = step ?? max / 20;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onCommit(Math.min(max, value + inc));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onCommit(Math.max(0, value - inc));
    }
  };

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(shown)}
      aria-valuetext={valueText}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        setDrag(null);
        onScrub?.(null);
      }}
      onKeyDown={onKeyDown}
      className={cn(
        "group relative flex h-4 cursor-pointer touch-none items-center outline-none",
        className,
      )}
    >
      <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/30">
        <div
          className={cn(
            "absolute inset-y-0 left-0 rounded-full bg-white group-hover:bg-primary group-focus-visible:bg-primary",
            drag !== null && "bg-primary",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div
        className={cn(
          "pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-0 shadow-md group-hover:opacity-100 group-focus-visible:opacity-100",
          drag !== null && "opacity-100",
        )}
        style={{ left: `${pct}%` }}
      />
    </div>
  );
}
