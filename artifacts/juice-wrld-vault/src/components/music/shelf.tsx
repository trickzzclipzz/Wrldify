import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface ShelfProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/** A titled, horizontally scrolling row of cards with arrow controls. */
export function Shelf({
  title,
  subtitle,
  action,
  children,
  className,
}: ShelfProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = rowRef.current;
    if (el)
      el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };
  return (
    <section className={cn("group/shelf", className)} aria-label={title}>
      <div className="mb-1 flex items-end justify-between gap-4 px-4 sm:px-6">
        <div className="min-w-0">
          {subtitle && <div className="text-sm text-subdued">{subtitle}</div>}
          <h2 className="truncate font-display text-xl font-bold tracking-tight sm:text-2xl">
            {title}
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action}
          <div className="hidden gap-2 sm:flex">
            <button
              type="button"
              aria-label={`Scroll ${title} left`}
              onClick={() => scroll(-1)}
              className="grid size-8 place-items-center rounded-full bg-black/40 text-subdued opacity-0 transition hover:bg-black/70 hover:text-white group-hover/shelf:opacity-100 focus-visible:opacity-100"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`Scroll ${title} right`}
              onClick={() => scroll(1)}
              className="grid size-8 place-items-center rounded-full bg-black/40 text-subdued opacity-0 transition hover:bg-black/70 hover:text-white group-hover/shelf:opacity-100 focus-visible:opacity-100"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        </div>
      </div>
      <div
        ref={rowRef}
        className="no-scrollbar flex snap-x scroll-px-4 overflow-x-auto px-2 sm:scroll-px-6 sm:px-3 [&>*]:snap-start"
      >
        {children}
      </div>
    </section>
  );
}
