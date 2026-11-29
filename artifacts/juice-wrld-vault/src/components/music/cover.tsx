import { useState } from "react";
import { Music } from "lucide-react";
import { rawCoverUrl } from "@/lib/api";
import { cn } from "@/lib/utils";

interface CoverProps {
  image: string | null | undefined;
  /** Intrinsic pixel size; layout is controlled by the surrounding classes. */
  size: number;
  alt?: string;
  className?: string;
  rounded?: "sm" | "md" | "full" | "none";
  eager?: boolean;
}

/**
 * Album / song artwork from the public API, with a branded fallback tile.
 */
export function Cover(props: CoverProps) {
  // Remount when the image changes so the fallback chain restarts.
  return <CoverInner key={props.image ?? "none"} {...props} />;
}

function CoverInner({
  image,
  size,
  alt = "",
  className,
  rounded = "sm",
  eager,
}: CoverProps) {
  const [stage, setStage] = useState(0);
  const sources = [rawCoverUrl(image)].filter(Boolean) as string[];
  const src = sources[stage];
  const radius = {
    sm: "rounded-[4px]",
    md: "rounded-md",
    full: "rounded-full",
    none: "",
  }[rounded];

  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt || "No artwork"}
        className={cn(
          "grid aspect-square place-items-center bg-gradient-to-br from-[#2a2a2a] to-[#1a1a1a] text-essential-subdued",
          radius,
          className,
        )}
      >
        <Music className="size-1/3" aria-hidden />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      onError={() => setStage((s) => s + 1)}
      className={cn(
        "aspect-square bg-surface-highlight object-cover",
        radius,
        className,
      )}
    />
  );
}
