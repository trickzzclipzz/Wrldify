import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { CollectionView, MetaDot } from "@/components/music/collection-view";
import { Cover } from "@/components/music/cover";
import {
  EmptyState,
  ErrorState,
  TrackListSkeleton,
} from "@/components/music/states";
import { TrackList } from "@/components/music/track-list";
import { getAlbum } from "@/lib/api";
import { year } from "@/lib/format";
import { useApi } from "@/hooks/use-api";
import type { PlayContext } from "@/player/library";

export const Route = createFileRoute("/album/$albumId")({
  component: AlbumPage,
});

function AlbumPage() {
  const { albumId } = Route.useParams();
  const id = /^\d+$/.test(albumId) ? Number(albumId) : NaN;
  const albumState = useApi(
    Number.isSafeInteger(id) && id > 0 ? `album:${id}` : null,
    () => getAlbum(id),
  );
  const album = albumState.data;
  const context = useMemo<PlayContext | null>(
    () =>
      album
        ? {
            kind: "album",
            id: album.id,
            name: album.title,
            image: album.cover,
          }
        : null,
    [album],
  );

  if (!Number.isSafeInteger(id) || id < 1)
    return (
      <EmptyState
        title="Invalid album"
        body="This album address is not valid."
      />
    );
  if (albumState.error)
    return <ErrorState error={albumState.error} onRetry={albumState.reload} />;
  if (albumState.loading || !album) {
    if (!albumState.loading)
      return (
        <EmptyState
          title="Album not found"
          body="This collection is not in the public vault."
        />
      );
    return <TrackListSkeleton rows={8} />;
  }

  return (
    <CollectionView
      color="#7041a6"
      art={
        <Cover
          image={album.cover}
          size={464}
          alt={`${album.title} cover`}
          className="w-full"
          rounded="sm"
          eager
        />
      }
      type={album.type}
      title={album.title}
      description={album.description}
      meta={
        <>
          <span>Juice WRLD</span>
          <MetaDot />
          <span>{year(album.releaseDate)}</span>
          <MetaDot />
          <span>{album.tracks.length} tracks</span>
        </>
      }
      tracks={album.tracks}
      context={context!}
    >
      <TrackList
        tracks={album.tracks}
        context={context!}
        secondary="none"
        showArt={false}
      />
    </CollectionView>
  );
}
