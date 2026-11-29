import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CollectionView } from "@/components/music/collection-view";
import { Cover } from "@/components/music/cover";
import {
  EmptyState,
  ErrorState,
  TrackListSkeleton,
} from "@/components/music/states";
import { TrackList } from "@/components/music/track-list";
import { getEras, getSongs, type Track } from "@/lib/api";
import { eraMeta } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { useApi } from "@/hooks/use-api";
import type { PlayContext } from "@/player/library";

export const Route = createFileRoute("/era/$eraName")({ component: EraPage });

function EraPage() {
  const { eraName } = Route.useParams();
  const erasState = useApi("eras", getEras);
  const match = erasState.data?.find(
    (era) => era.name.toLowerCase() === eraName.toLowerCase(),
  );
  const meta = eraMeta(match?.name ?? eraName);
  const key = match?.name ?? eraName;
  const songsState = useApi(match ? `era:${match.name}` : null, () =>
    getSongs({ era: match!.name, page: 1, pageSize: 40 }),
  );
  const [extraByEra, setExtraByEra] = useState<Record<string, Track[]>>({});
  const [pageByEra, setPageByEra] = useState<Record<string, number>>({});
  const [moreByEra, setMoreByEra] = useState<Record<string, boolean>>({});
  const [moreLoading, setMoreLoading] = useState(false);
  const [moreError, setMoreError] = useState<Error | null>(null);
  const tracks = [
    ...(songsState.data?.results ?? []),
    ...(extraByEra[key] ?? []),
  ];
  const page = pageByEra[key] ?? 1;
  const hasMore = moreByEra[key] ?? Boolean(songsState.data?.next);
  const context = useMemo<PlayContext>(
    () => ({
      kind: "era",
      era: match?.name ?? eraName,
      name: meta?.title ?? match?.name ?? eraName,
      image: meta?.cover ?? null,
    }),
    [eraName, match, meta],
  );

  if (erasState.error)
    return <ErrorState error={erasState.error} onRetry={erasState.reload} />;
  if (erasState.loading) return <TrackListSkeleton rows={6} />;
  if (!match)
    return (
      <EmptyState
        title="Era not found"
        body="No era in the public vault matches this address."
      />
    );
  if (songsState.error)
    return <ErrorState error={songsState.error} onRetry={songsState.reload} />;
  if (songsState.loading) return <TrackListSkeleton rows={8} />;

  return (
    <CollectionView
      color={meta?.color ?? "#7145a1"}
      art={
        <Cover
          image={meta?.cover ?? null}
          size={464}
          alt={`${meta?.title ?? match.name} era artwork`}
          className="w-full"
        />
      }
      type="Juice WRLD era"
      title={meta?.title ?? match.name}
      description={match.description}
      meta={
        <>
          <span>{match.timeFrame || "Vault era"}</span>
          <span className="mx-1" aria-hidden>
            •
          </span>
          <span>{formatNumber(match.playCount)} plays</span>
        </>
      }
      tracks={tracks}
      context={context}
    >
      <TrackList
        tracks={tracks}
        context={context}
        secondary="era"
        startNumber={(page - 1) * 40 + 1}
      />
      {moreError && (
        <ErrorState error={moreError} onRetry={() => void loadMore()} />
      )}
      {hasMore && (
        <div className="flex justify-center px-4 py-8">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={moreLoading}
            className="rounded-full bg-white/10 px-6 py-3 text-sm font-bold transition hover:bg-white/20 disabled:opacity-50"
          >
            {moreLoading ? "Loading tracks…" : "Load more"}
          </button>
        </div>
      )}
      {tracks.length === 0 && !songsState.loading && (
        <EmptyState title="No tracks in this era" />
      )}
    </CollectionView>
  );

  async function loadMore() {
    if (!match || moreLoading) return;
    setMoreLoading(true);
    setMoreError(null);
    try {
      const nextPage = page + 1;
      const result = await getSongs({
        era: match.name,
        page: nextPage,
        pageSize: 40,
      });
      setExtraByEra((previous) => ({
        ...previous,
        [key]: [...(previous[key] ?? []), ...result.results],
      }));
      setPageByEra((previous) => ({ ...previous, [key]: nextPage }));
      setMoreByEra((previous) => ({ ...previous, [key]: result.next }));
    } catch (error) {
      setMoreError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setMoreLoading(false);
    }
  }
}
