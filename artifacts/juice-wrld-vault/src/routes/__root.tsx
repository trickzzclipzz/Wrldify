import { Outlet, createRootRoute } from "@tanstack/react-router";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NotFoundPage } from "@/components/error-pages";
import { AppShell } from "@/components/layout/app-shell";
import { UiProvider } from "@/components/layout/ui-state";
import { LibraryProvider } from "@/player/library";
import { PlayerProvider } from "@/player/player";

import "../styles.css";

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
});

function RootLayout() {
  return (
    <LibraryProvider>
      <PlayerProvider>
        <UiProvider>
          <TooltipProvider>
            <AppShell>
              <Outlet />
            </AppShell>
            <Toaster theme="dark" position="bottom-center" offset={96} />
          </TooltipProvider>
        </UiProvider>
      </PlayerProvider>
    </LibraryProvider>
  );
}
