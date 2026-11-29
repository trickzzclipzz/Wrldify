import { Link } from "@tanstack/react-router";
import type { PlayContext } from "@/player/library";

/** A typed navigation target, so cards and rows can link without string paths. */
export type Target =
  | { kind: "album"; id: number }
  | { kind: "era"; era: string }
  | { kind: "category"; value: string }
  | { kind: "song"; id: number }
  | { kind: "search"; q: string }
  | { kind: "liked" }
  | { kind: "home" };

interface TargetLinkProps {
  target: Target;
  className?: string;
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
  "aria-label"?: string;
}

export function TargetLink({ target, ...rest }: TargetLinkProps) {
  switch (target.kind) {
    case "album":
      return (
        <Link
          to="/album/$albumId"
          params={{ albumId: String(target.id) }}
          {...rest}
        />
      );
    case "era":
      return (
        <Link to="/era/$eraName" params={{ eraName: target.era }} {...rest} />
      );
    case "category":
      return (
        <Link
          to="/category/$category"
          params={{ category: target.value }}
          {...rest}
        />
      );
    case "song":
      return (
        <Link
          to="/song/$songId"
          params={{ songId: String(target.id) }}
          {...rest}
        />
      );
    case "search":
      return <Link to="/search" search={{ q: target.q }} {...rest} />;
    case "liked":
      return <Link to="/collection/tracks" {...rest} />;
    default:
      return <Link to="/" {...rest} />;
  }
}

export function contextTarget(ctx: PlayContext): Target {
  switch (ctx.kind) {
    case "album":
      return { kind: "album", id: ctx.id };
    case "era":
      return { kind: "era", era: ctx.era };
    case "category":
      return { kind: "category", value: ctx.value };
    case "song":
      return { kind: "song", id: ctx.id };
    case "search":
      return { kind: "search", q: ctx.q };
    case "liked":
      return { kind: "liked" };
    default:
      return { kind: "home" };
  }
}
