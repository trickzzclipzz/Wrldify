import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { usePlayer } from "@/player/player";
import { FullscreenPlayer, MiniPlayer } from "./mobile-player";
import { MobileNav } from "./mobile-nav";
import { NowPlayingPanel } from "./now-playing-panel";
import { PlayerBar } from "./player-bar";
import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";
import { useUi } from "./ui-state";

/** Spotify-style desktop frame (library | main | now playing) and phone layout. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const mainRef = useRef<HTMLElement>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { panel } = useUi();
  const { current } = usePlayer();
  const isAuthRoute = pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up");

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  const showPanel = panel !== null && (panel === "queue" || current !== null);

  if (isAuthRoute) {
    return (
      <div className="min-h-[100dvh] bg-[#101012] text-white">
        <main id="main" className="min-h-[100dvh]">{children}</main>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-black text-white">
      <div className="hidden md:block">
        <TopBar />
      </div>
      <div className="flex min-h-0 flex-1 gap-2 md:px-2">
        <div className="hidden md:flex">
          <Sidebar />
        </div>
        <main
          ref={mainRef}
          id="main"
          className="scroll-area relative min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-surface md:rounded-lg"
        >
          {children}
        </main>
        {showPanel && (
          <div className="hidden lg:flex">
            <NowPlayingPanel />
          </div>
        )}
      </div>
      <div className="hidden md:block">
        <PlayerBar />
      </div>
      <div className="md:hidden">
        <MiniPlayer />
        <MobileNav />
      </div>
      <FullscreenPlayer />
    </div>
  );
}
