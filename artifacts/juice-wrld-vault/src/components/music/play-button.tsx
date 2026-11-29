import { LoaderCircle, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

interface PlayButtonProps {
  playing: boolean;
  loading?: boolean;
  onClick: (e: React.MouseEvent) => void;
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
}

/** The big violet circular play button. */
export function PlayButton({
  playing,
  loading,
  onClick,
  size = "lg",
  label,
  className,
}: PlayButtonProps) {
  const dims = {
    sm: "size-10 [&_svg]:size-4",
    md: "size-12 [&_svg]:size-5",
    lg: "size-14 [&_svg]:size-6",
  }[size];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label ?? (playing ? "Pause" : "Play")}
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_24px_rgb(0_0_0/0.5)] transition-[transform,background-color] duration-150 hover:scale-105 hover:bg-primary-hover active:scale-95 motion-reduce:transition-none",
        dims,
        className,
      )}
    >
      {loading && playing ? (
        <LoaderCircle className="animate-spin" aria-hidden />
      ) : playing ? (
        <Pause className="fill-current" aria-hidden />
      ) : (
        <Play className="ml-0.5 fill-current" aria-hidden />
      )}
    </button>
  );
}
