import { Heart } from "lucide-react";
import type { Track } from "@/lib/api";
import { useLibrary } from "@/player/library";
import { cn } from "@/lib/utils";

export function LikeButton({
  track,
  className,
  size = "md",
}: {
  track: Track;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const { isLiked, toggleLike } = useLibrary();
  const liked = isLiked(track.id);
  const icon = { sm: "size-4", md: "size-[18px]", lg: "size-7" }[size];
  return (
    <button
      type="button"
      aria-label={liked ? "Remove from Liked Songs" : "Save to Liked Songs"}
      aria-pressed={liked}
      onClick={(e) => {
        e.stopPropagation();
        toggleLike(track);
      }}
      className={cn(
        "grid place-items-center rounded-full p-1 transition-colors hover:scale-105",
        liked ? "text-primary" : "text-subdued hover:text-white",
        className,
      )}
    >
      <Heart className={cn(icon, liked && "fill-current")} aria-hidden />
    </button>
  );
}
