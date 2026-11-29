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
import { getSongs, type Track } from "@/lib/api";
import { CATEGORIES, categoryMeta } from "@/lib/catalog";
import { useApi } from "@/hooks/use-api";
import type { PlayContext } from "@/player/library";

export const Route = createFileRoute("/category/$category")({
  component: CategoryPage,
});

function CategoryPage() {
  const { category } = Route.useParams();
  const meta = categoryMeta(category);
  const valid = CATEGORIES.some((item) => item.value === category);
  const songsState = useApi(valid ? `category:${category}` : null, () =>
    getSongs({ category, page: 1, pageSize: 40 }),
  );
  const [extraByCategory, setExtraByCategory] = useState<
    Record<string, Track[]>
  >({});
  const [pageByCategory, setPageByCategory] = useState<Record<string, number>>(
    {},
  );
  const [moreByCategory, setMoreByCategory] = useState<Record<string, boolean>>(
    {},
  );
  const [moreLoading, setMoreLoading] = useState(false);
  const [moreError, setMoreError] = useState<Error | null>(null);
  const extraTracks = extraByCategory[category] ?? [];
  const tracks = [...(songsState.data?.results ?? []), ...extraTracks];
  const hasMore = moreByCategory[category] ?? Boolean(songsState.data?.next);
  const page = pageByCategory[category] ?? 1;
  const context = useMemo<PlayContext>(
    () => ({
      kind: "category",
      value: category,
      name: meta?.label ?? category,
      image: meta?.cover ?? null,
    }),
    [category, meta],
  );

  if (!valid)
    return (
      <EmptyState
        title="Unknown collection"
        body="This category is not part of the public vault."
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
          alt={`${meta?.label} collection artwork`}
          className="w-full"
        />
      }
      type="Browse category"
      title={meta?.label ?? category}
      description={meta?.blurb}
      meta={<span>{songsState.data?.count ?? 0} songs in the vault</span>}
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
      {!tracks.length && !songsState.loading && (
        <EmptyState
          title="No tracks here yet"
          body="The public API returned no songs for this category."
        />
      )}
    </CollectionView>
  );

  async function loadMore() {
    if (!valid || moreLoading) return;
    setMoreLoading(true);
    setMoreError(null);
    try {
      const nextPage = page + 1;
      const result = await getSongs({ category, page: nextPage, pageSize: 40 });
      setExtraByCategory((previous) => ({
        ...previous,
        [category]: [...(previous[category] ?? []), ...result.results],
      }));
      setPageByCategory((previous) => ({ ...previous, [category]: nextPage }));
      setMoreByCategory((previous) => ({
        ...previous,
        [category]: result.next,
      }));
    } catch (error) {
      setMoreError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setMoreLoading(false);
    }
  }
}
