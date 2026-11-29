import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { getSong } from "@/lib/api";
import { categoryLabel, eraMeta } from "@/lib/catalog";
import { cleanMultiline } from "@/lib/format";
import { useApi } from "@/hooks/use-api";
import { usePlayer } from "@/player/player";
import { Cover } from "@/components/music/cover";
import { LikeButton } from "@/components/music/like-button";
import { TargetLink, contextTarget } from "@/components/music/target-link";
import { CategoryBadge } from "@/components/music/track-list";
import { Skeleton } from "@/components/ui/skeleton";
import { QueueList } from "./queue-list";
import { useUi } from "./ui-state";

function Credit({ role, value }: { role: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <div className="text-white">{value}</div>
      <div className="text-sm text-subdued">{role}</div>
    </div>
  );
}

export function NowPlayingPanel() {
  const { panel, setPanel } = useUi();
  const { current, context, upcoming, jumpTo } = usePlayer();
  const detail = useApi(current ? `song:${current.id}` : null, () =>
    getSong(current!.id),
  );
  const era = eraMeta(current?.era ?? detail.data?.era);
  const nextUp = upcoming[0];

  return (
    <aside
      aria-label={panel === "queue" ? "Queue" : "Now playing"}
      className="flex w-[320px] shrink-0 flex-col overflow-hidden rounded-lg bg-surface xl:w-[360px]"
    >
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-4">
        {panel === "queue" ? (
          <h2 className="font-bold">Queue</h2>
        ) : context ? (
          <TargetLink
            target={contextTarget(context)}
            className="truncate font-bold hover:underline"
          >
            {context.name}
          </TargetLink>
        ) : (
          <h2 className="font-bold">Now playing</h2>
        )}
        <button
          type="button"
          onClick={() => setPanel(null)}
          aria-label="Close panel"
          className="grid size-8 shrink-0 place-items-center rounded-full text-subdued hover:bg-surface-highlight hover:text-white"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="scroll-area min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {panel === "queue" ? (
          <QueueList />
        ) : !current ? (
          <div className="grid h-full place-items-center pb-16 text-center text-sm text-subdued">
            Nothing playing yet.
            <br />
            Hit play on any album or era.
          </div>
        ) : (
          <div className="space-y-4">
            <Cover
              image={current.image}
              size={360}
              alt={`${current.name} artwork`}
              rounded="md"
              className="w-full shadow-xl"
              eager
            />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <TargetLink
                  target={{ kind: "song", id: current.id }}
                  className="block truncate font-display text-2xl font-bold hover:underline"
                >
                  {current.name}
                </TargetLink>
                <div className="truncate text-subdued">
                  {current.artists || detail.data?.artists || "Juice WRLD"}
                </div>
              </div>
              <LikeButton track={current} size="md" className="mt-1" />
            </div>

            {/* era card */}
            {era && (
              <TargetLink
                target={{ kind: "era", era: era.name }}
                className="relative block overflow-hidden rounded-lg"
              >
                <div
                  className="relative h-40"
                  style={{ backgroundColor: era.color }}
                >
                  <Cover
                    image={era.cover}
                    size={360}
                    alt=""
                    rounded="none"
                    className="absolute inset-0 size-full opacity-60"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                  <div className="absolute left-4 top-3 text-sm font-bold">
                    About the era
                  </div>
                  <div className="absolute bottom-3 left-4 right-4">
                    <div className="font-display text-xl font-bold">
                      {era.title}
                    </div>
                    {detail.data?.eraTimeFrame && (
                      <div className="text-sm text-white/80">
                        {detail.data.eraTimeFrame}
                      </div>
                    )}
                  </div>
                </div>
              </TargetLink>
            )}

            {/* credits */}
            <section className="rounded-lg bg-surface-elevated p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold">Credits</h3>
                <Link
                  to="/song/$songId"
                  params={{ songId: String(current.id) }}
                  className="text-sm font-bold text-subdued hover:text-white hover:underline"
                >
                  Show all
                </Link>
              </div>
              {detail.loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-4 w-2/3 bg-surface-highlight" />
                  <Skeleton className="h-4 w-1/2 bg-surface-highlight" />
                </div>
              ) : detail.data ? (
                <div className="space-y-3">
                  <Credit
                    role="Main Artist"
                    value={detail.data.artists || "Juice WRLD"}
                  />
                  <Credit
                    role="Producers"
                    value={detail.data.producers ?? ""}
                  />
                  <Credit role="Engineers" value={detail.data.engineers} />
                  <Credit
                    role="Recorded at"
                    value={detail.data.recordingLocations}
                  />
                  <div className="flex items-center gap-2 pt-1 text-sm text-subdued">
                    <CategoryBadge category={detail.data.category} />
                    {categoryLabel(detail.data.category)}
                    {detail.data.leakType ? ` • ${detail.data.leakType}` : ""}
                  </div>
                </div>
              ) : (
                <div className="text-sm text-subdued">
                  Credits unavailable right now.
                </div>
              )}
            </section>

            {detail.data?.additionalInfo && (
              <section className="rounded-lg bg-surface-elevated p-4">
                <h3 className="mb-2 font-bold">About this song</h3>
                <p className="whitespace-pre-line text-sm text-subdued">
                  {cleanMultiline(detail.data.additionalInfo)}
                </p>
              </section>
            )}

            {nextUp && (
              <section className="rounded-lg bg-surface-elevated p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-bold">Next in queue</h3>
                  <button
                    type="button"
                    onClick={() => setPanel("queue")}
                    className="text-sm font-bold text-subdued hover:text-white hover:underline"
                  >
                    Open queue
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => jumpTo(nextUp)}
                  className="flex w-full items-center gap-3 rounded-md p-1 text-left hover:bg-white/10"
                >
                  <Cover
                    image={nextUp.track.image}
                    size={48}
                    alt=""
                    className="size-12"
                  />
                  <div className="min-w-0">
                    <div className="truncate">{nextUp.track.name}</div>
                    <div className="truncate text-sm text-subdued">
                      {nextUp.track.artists || "Juice WRLD"}
                    </div>
                  </div>
                </button>
              </section>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
