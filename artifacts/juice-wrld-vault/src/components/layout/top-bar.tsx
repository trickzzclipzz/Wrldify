import { useEffect, useRef } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, House, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { VaultMark } from "./logo";
import { WrldifyAccountButton } from "./wrldify-account";

/** Desktop global bar: history arrows, home, and the big search pill. */
export function TopBar() {
  const navigate = useNavigate();
  const location = useRouterState({ select: (s) => s.location });
  const onSearch = location.pathname === "/search";
  const routeQ =
    onSearch && typeof (location.search as { q?: unknown }).q === "string"
      ? ((location.search as { q?: string }).q ?? "")
      : "";
  const value = routeQ;
  const inputRef = useRef<HTMLInputElement>(null);

  // keyboard shortcut: "/" focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(t.tagName)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const update = (q: string) => {
    void navigate({ to: "/search", search: { q }, replace: onSearch });
  };

  return (
    <div className="flex h-16 shrink-0 items-center gap-2 px-2">
      <Link
        to="/"
        aria-label="Wrldify home"
        className="flex h-12 items-center px-1"
      >
        <span className="flex items-center gap-2 pr-1"><VaultMark className="size-8 transition-transform hover:scale-105" /><span className="hidden font-display text-base font-extrabold tracking-tight text-white sm:inline">Wrld<span className="text-primary">ify</span></span></span>
      </Link>
      <div className="flex gap-1">
        <button
          type="button"
          aria-label="Go back"
          onClick={() => window.history.back()}
          className="grid size-8 place-items-center rounded-full bg-black/70 text-subdued hover:text-white"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Go forward"
          onClick={() => window.history.forward()}
          className="grid size-8 place-items-center rounded-full bg-black/70 text-subdued hover:text-white"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      <div className="mx-auto flex w-full max-w-[560px] items-center gap-2">
        <Link
          to="/"
          aria-label="Home"
          activeOptions={{ exact: true }}
          className="grid size-12 shrink-0 place-items-center rounded-full bg-surface-elevated text-subdued transition-transform hover:scale-105 hover:text-white data-[status=active]:text-white"
        >
          <House className="size-6" aria-hidden />
        </Link>
        <form
          role="search"
          className="group relative flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            update(value.trim());
          }}
        >
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-6 -translate-y-1/2 text-subdued group-focus-within:text-white"
            aria-hidden
          />
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => update(e.target.value)}
            onFocus={() => {
              if (!onSearch)
                void navigate({ to: "/search", search: { q: value } });
            }}
            placeholder="What do you want to play?"
            aria-label="Search the vault"
            className={cn(
              "h-12 w-full rounded-full bg-surface-elevated pl-12 pr-12 text-base text-white outline-none ring-white transition-[box-shadow,background-color] placeholder:text-subdued hover:bg-surface-highlight focus:ring-2",
            )}
          />
          {value && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => update("")}
              className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center text-subdued hover:text-white"
            >
              <X className="size-5" aria-hidden />
            </button>
          )}
        </form>
      </div>
      <div className="flex shrink-0 items-center justify-end pr-2">
        <WrldifyAccountButton />
      </div>
    </div>
  );
}
