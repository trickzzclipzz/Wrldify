import type { PlayContext } from "@/player/library";

export function contextTypeLabel(ctx: PlayContext | null) {
  if (!ctx) return "";
  switch (ctx.kind) {
    case "album":
      return "album";
    case "era":
      return "era";
    case "category":
      return "collection";
    case "liked":
      return "playlist";
    case "search":
      return "search";
    case "song":
      return "song";
    default:
      return "playlist";
  }
}
