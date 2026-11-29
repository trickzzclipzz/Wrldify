import { Link } from "@tanstack/react-router";
import { House, Library, Search } from "lucide-react";

/** Bottom tab bar on phones. */
export function MobileNav() {
  const item =
    "flex flex-1 flex-col items-center gap-1 pt-2 pb-1 text-[11px] text-subdued data-[status=active]:text-white";
  return (
    <nav
      aria-label="Main"
      className="flex bg-gradient-to-t from-black via-black/95 to-black/70 pb-[max(env(safe-area-inset-bottom),6px)]"
    >
      <Link to="/" activeOptions={{ exact: true }} className={item}>
        <House className="size-6" aria-hidden />
        Home
      </Link>
      <Link to="/search" search={{ q: "" }} className={item}>
        <Search className="size-6" aria-hidden />
        Search
      </Link>
      <Link to="/library" className={item}>
        <Library className="size-6" aria-hidden />
        Your Library
      </Link>
    </nav>
  );
}
