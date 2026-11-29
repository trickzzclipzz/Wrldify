import { Cover } from "./cover";
import { TargetLink, type Target } from "./target-link";

/** Spotify "Browse all" tile: colour block, title, tilted artwork. */
export function BrowseTile({
  target,
  title,
  color,
  image,
}: {
  target: Target;
  title: string;
  color: string;
  image: string | null;
}) {
  return (
    <TargetLink
      target={target}
      className="relative block aspect-[16/10] overflow-hidden rounded-lg p-4 transition-transform hover:scale-[1.02] motion-reduce:transition-none"
    >
      <span className="absolute inset-0" style={{ backgroundColor: color }} />
      <span className="relative z-10 block max-w-[70%] font-display text-xl font-bold leading-tight sm:text-2xl">
        {title}
      </span>
      <Cover
        image={image}
        size={120}
        alt=""
        className="absolute -bottom-1 -right-4 size-[45%] max-w-[120px] rotate-[25deg] shadow-[0_2px_4px_0_rgb(0_0_0/0.2)]"
      />
    </TargetLink>
  );
}
