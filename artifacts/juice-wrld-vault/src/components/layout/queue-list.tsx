import { X } from "lucide-react";
import type { Track } from "@/lib/api";
import { cn } from "@/lib/utils";
import { usePlayer, type UpcomingItem } from "@/player/player";
import { Cover } from "@/components/music/cover";
import { EqBars } from "@/components/music/eq-bars";
import { EmptyState } from "@/components/music/states";

function QueueRow({
  track,
  onClick,
  active,
  playing,
  onRemove,
}: {
  track: Track;
  onClick?: () => void;
  active?: boolean;
  playing?: boolean;
  onRemove?: () => void;
}) {
  return (
    <div className="group flex items-center gap-3 rounded-md p-2 hover:bg-white/10">
      <button
        type="button"
        onClick={onClick}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <div className="relative shrink-0">
          <Cover image={track.image} size={48} alt="" className="size-12" />
          {active && (
            <span className="absolute inset-0 grid place-items-center rounded-[4px] bg-black/50">
              <EqBars playing={Boolean(playing)} />
            </span>
          )}
        </div>
        <div className="min-w-0">
          <div
            className={cn("truncate", active ? "text-primary" : "text-white")}
          >
            {track.name}
          </div>
          <div className="truncate text-sm text-subdued">
            {track.artists || "Juice WRLD"}
            {track.eraTitle || track.album
              ? ` • ${track.album ?? track.eraTitle}`
              : ""}
          </div>
        </div>
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${track.name} from queue`}
          className="grid size-8 shrink-0 place-items-center text-subdued opacity-0 hover:text-white group-hover:opacity-100 focus-visible:opacity-100"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** "Now playing" + "Next in queue" + "Next from: …" */
export function QueueList({ limit = 60 }: { limit?: number }) {
  const {
    current,
    isPlaying,
    upcoming,
    jumpTo,
    removeFromQueue,
    clearQueue,
    context,
  } = usePlayer();
  if (!current) {
    return (
      <EmptyState
        title="Your queue is empty"
        body="Play something from an album, era or search and it will show up here."
      />
    );
  }
  const manual = upcoming.filter((u) => u.manual);
  const rest = upcoming.filter((u) => !u.manual).slice(0, limit);
  const row = (u: UpcomingItem) => (
    <QueueRow
      key={`${u.manual ? "m" : "c"}-${u.index}-${u.track.id}`}
      track={u.track}
      onClick={() => jumpTo(u)}
      onRemove={u.manual ? () => removeFromQueue(u.index) : undefined}
    />
  );
  return (
    <div className="space-y-6">
      <section>
        <h3 className="mb-2 px-2 font-bold">Now playing</h3>
        <QueueRow track={current} active playing={isPlaying} />
      </section>
      {manual.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between px-2">
            <h3 className="font-bold">Next in queue</h3>
            <button
              type="button"
              onClick={clearQueue}
              className="text-sm font-bold text-subdued hover:text-white"
            >
              Clear queue
            </button>
          </div>
          {manual.map(row)}
        </section>
      )}
      {rest.length > 0 && (
        <section>
          <h3 className="mb-2 px-2 font-bold">
            Next from: <span className="text-subdued">{context?.name}</span>
          </h3>
          {rest.map(row)}
        </section>
      )}
    </div>
  );
}
