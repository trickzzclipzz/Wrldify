import { MediaSession } from "@capgo/capacitor-media-session";
import { DownloadAppOverlay } from "./components/download-app-modal";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { ClerkProvider } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getRouter } from "./router";

const router = getRouter();
const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: true, staleTime: 30_000 } },
});
const publishableKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

createRoot(document.getElementById("root")!).render(
  <ClerkProvider
    publishableKey={publishableKey}
    proxyUrl={import.meta.env.VITE_CLERK_PROXY_URL}
  >
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </ClerkProvider>,
);

document.addEventListener("play", async () => {
  try {
    await MediaSession.setMetadata({
      title: document.title || "Wrldify",
      artist: "Juice WRLD",
      album: "Wrldify Vault",
      artwork: [{ src: `${window.location.origin}/wrldify-logo.jpg`, sizes: "512x512", type: "image/jpeg" }],
    });
    await MediaSession.setPlaybackState({ playbackState: "playing" });
  } catch {}
}, true);
document.addEventListener("pause", async () => {
  try { await MediaSession.setPlaybackState({ playbackState: "paused" }); } catch {}
}, true);
