import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { Heart } from "lucide-react";
import { CollectionView } from "@/components/music/collection-view";
import { EmptyState, TrackListSkeleton } from "@/components/music/states";
import { TrackList } from "@/components/music/track-list";
import { useLibrary } from "@/player/library";
import type { PlayContext } from "@/player/library";

export const Route = createFileRoute("/collection/tracks")({
  component: LikedSongsPage,
});

function LikedSongsPage() {
  const { liked, hydrated } = useLibrary();
  const context = useMemo<PlayContext>(
    () => ({ kind: "liked", name: "Liked Songs", image: null }),
    [],
  );
  if (!hydrated) return <TrackListSkeleton rows={6} />;
  return (
    <CollectionView
      color="#5c3288"
      art={
        <div className="grid aspect-square w-full place-items-center bg-gradient-to-br from-[#9b61cf] via-[#613ca0] to-[#271b48]">
          <Heart className="size-20 fill-white/20 text-white" aria-hidden />
        </div>
      }
      type="Personal collection"
      title="Liked Songs"
      description="The tracks you saved, gathered in one place."
      meta={<span>{liked.length} saved tracks</span>}
      tracks={liked}
      context={context}
    >
      {liked.length ? (
        <TrackList tracks={liked} context={context} secondary="era" />
      ) : (
        <EmptyState
          title="Your liked songs live here"
          body="Save tracks from any song menu and they will be waiting in this collection."
        />
      )}
    </CollectionView>
  );
}
