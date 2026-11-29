import { useEffect, useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { useAuth, useUser } from "@clerk/react";
import { Check, ChevronDown, LogOut, UserRound, X } from "lucide-react";
import { VaultMark } from "@/components/layout/logo";
import { useLibrary } from "@/player/library";

export function WrldifyAccountButton() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useAuth();
  const { displayName, saveDisplayName, syncing, syncError, retrySync } = useLibrary();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraftName(displayName || user?.fullName || user?.firstName || "");
  }, [displayName, user?.id, user?.fullName, user?.firstName]);

  if (!isLoaded) {
    return <span className="size-9 animate-pulse rounded-full bg-white/10" aria-label="Loading account" />;
  }

  if (!isSignedIn || !user) {
    return (
      <div className="flex items-center gap-2">
        <Link
          to="/sign-in"
          className="inline-flex h-9 items-center gap-2 rounded-full border border-white/15 px-3.5 text-xs font-bold text-white/75 transition hover:border-white/40 hover:text-white"
        >
          <UserRound className="size-3.5" aria-hidden />
          Sign in
        </Link>
        <Link
          to="/sign-up"
          className="inline-flex h-9 items-center rounded-full bg-white px-4 text-xs font-extrabold text-[#17151a] transition hover:bg-[#d9c4ff]"
        >
          Create account
        </Link>
      </div>
    );
  }

  const identity = displayName || user.fullName || user.firstName || "Listener";
  const initials = identity.trim().slice(0, 1).toUpperCase();
  const commitName = () => {
    const value = draftName.trim();
    if (!value) return;
    saveDisplayName(value);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
        className="flex h-10 items-center gap-2 rounded-full border border-white/10 bg-[#1c1b20] py-1 pl-1 pr-3 text-left transition hover:border-white/25 hover:bg-[#25232a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {user.imageUrl ? (
          <img src={user.imageUrl} alt="" className="size-8 rounded-full object-cover" />
        ) : (
          <span className="grid size-8 place-items-center rounded-full bg-[#704bb0] text-xs font-bold">{initials}</span>
        )}
        <span className="hidden max-w-28 truncate text-xs font-bold sm:block">{identity}</span>
        <ChevronDown className={`size-3.5 text-white/55 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Your Wrldify account"
          className="absolute right-0 top-[calc(100%+10px)] z-50 w-[min(21rem,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-[#1b1a1f] p-4 text-white shadow-[0_22px_70px_rgba(0,0,0,.55)]"
        >
          <div className="mb-4 flex items-start justify-between">
            <div className="flex items-center gap-3">
              <VaultMark className="size-10" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{identity}</p>
                <p className="truncate text-xs text-white/45">{user.primaryEmailAddress?.emailAddress}</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close account menu" className="rounded-md p-1 text-white/45 hover:bg-white/10 hover:text-white">
              <X className="size-4" />
            </button>
          </div>
          <label htmlFor="wrldify-display-name" className="mb-1.5 block text-[11px] font-bold uppercase tracking-[.12em] text-white/45">
            Profile name
          </label>
          <div className="flex gap-2">
            <input
              id="wrldify-display-name"
              value={draftName}
              onChange={(event) => { setDraftName(event.target.value); setSaved(false); }}
              maxLength={80}
              className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-black/25 px-3 text-sm outline-none transition focus:border-[#a970ff]"
              onKeyDown={(event) => { if (event.key === "Enter") commitName(); }}
            />
            <button type="button" onClick={commitName} aria-label="Save profile name" className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#a970ff] text-[#17131d] transition hover:bg-[#c09aff]">
              {saved ? <Check className="size-4" /> : <span className="text-xs font-extrabold">Save</span>}
            </button>
          </div>
          <div className="mt-3 min-h-5 text-[11px]">
            {syncing && <p className="text-white/45">Syncing your library…</p>}
            {syncError && <div className="flex items-center justify-between gap-2 text-[#ff9da7]"><span>{syncError}</span><button type="button" onClick={retrySync} className="shrink-0 underline underline-offset-2">Retry</button></div>}
            {!syncing && !syncError && <p className="text-white/35">Your profile and saved music follow you.</p>}
          </div>
          <div className="my-3 h-px bg-white/10" />
          <button
            type="button"
            onClick={async () => {
              setOpen(false);
              await signOut();
              void router.navigate({ to: "/" });
            }}
            className="flex h-10 w-full items-center gap-2 rounded-lg px-2 text-sm font-semibold text-white/70 transition hover:bg-white/7 hover:text-white"
          >
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
