import { useCallback } from "react";
import { toast } from "sonner";
import { getSongs } from "@/lib/api";
import { categoryMeta, eraMeta } from "@/lib/catalog";
import type { PlayContext } from "./library";
import { usePlayer } from "./player";

/** Play buttons on era / category cards: fetch the songs, then start playback. */
export function useRemotePlay() {
  const { playTracks, isContextActive, togglePlay } = usePlayer();

  const playEra = useCallback(
    async (era: string) => {
      const meta = eraMeta(era);
      const ctx: PlayContext = {
        kind: "era",
        era,
        name: meta?.title ?? era,
        image: meta?.cover ?? null,
      };
      if (isContextActive(ctx)) return togglePlay();
      try {
        const page = await getSongs({ era, pageSize: 100 });
        playTracks(page.results, 0, ctx);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Could not load this era",
        );
      }
    },
    [isContextActive, playTracks, togglePlay],
  );

  const playCategory = useCallback(
    async (value: string) => {
      const meta = categoryMeta(value);
      const ctx: PlayContext = {
        kind: "category",
        value,
        name: meta?.label ?? value,
        image: meta?.cover ?? null,
      };
      if (isContextActive(ctx)) return togglePlay();
      try {
        const page = await getSongs({ category: value, pageSize: 100 });
        playTracks(page.results, 0, ctx);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Could not load songs",
        );
      }
    },
    [isContextActive, playTracks, togglePlay],
  );

  return { playEra, playCategory };
}
