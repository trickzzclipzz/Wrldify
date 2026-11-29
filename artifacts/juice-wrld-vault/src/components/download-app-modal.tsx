import { useEffect, useState } from "react";
import { Download, Monitor, Smartphone, X, CheckCircle2 } from "lucide-react";

const APK_URL = "https://github.com/trickzzclipzz/Wrldify/releases/download/latest/app-debug.apk";

export function DownloadAppOverlay() {
  const [open, setOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);

  const isNativeApp =
    typeof window !== "undefined" &&
    (Boolean((window as any).Capacitor?.isNativePlatform?.()) ||
      window.matchMedia("(display-mode: standalone)").matches);

  useEffect(() => {
    if (window.location.pathname === "/download") {
      setOpen(true);
    }
    const onPop = () => setOpen(window.location.pathname === "/download");
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  if (isNativeApp) return null;

  const openDownload = () => {
    window.history.pushState({}, "", "/download");
    setOpen(true);
  };

  const closeDownload = () => {
    if (window.location.pathname === "/download") {
      window.history.pushState({}, "", "/");
    }
    setOpen(false);
  };

  const handleWindowsInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === "accepted") setInstalled(true);
      setDeferredPrompt(null);
    } else {
      alert("In Chrome or Edge on Windows/PC, click the Install App icon in the right side of the address bar (or Menu → Save and share → Install Wrldify).");
    }
  };

  return (
    <>
      <button
        onClick={openDownload}
        className="fixed top-3 right-3 z-40 flex items-center gap-1.5 rounded-full bg-purple-600/90 hover:bg-purple-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur transition"
      >
        <Download className="h-3.5 w-3.5" />
        Get App
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950 p-6 text-white shadow-2xl">
            <button
              onClick={closeDownload}
              className="absolute top-4 right-4 rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-5 flex items-center gap-3">
              <img
                src="/wrldify-logo.jpg"
                alt="Wrldify"
                className="h-12 w-12 rounded-xl object-cover"
              />
              <div>
                <h2 className="text-xl font-bold">Download Wrldify</h2>
                <p className="text-xs text-zinc-400">
                  Stream anywhere — native Android APK or Windows desktop app
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {/* Android APK Card */}
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="mb-2 flex items-center gap-2 font-semibold">
                  <Smartphone className="h-5 w-5 text-emerald-400" />
                  <span>Android App (.APK)</span>
                </div>
                <p className="mb-3 text-xs text-zinc-400">
                  Full standalone Android app with custom launcher icon, background playback, and offline track caching.
                </p>
                <a
                  href={APK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-emerald-400 transition"
                >
                  <Download className="h-4 w-4" />
                  Download Android APK
                </a>
                <p className="mt-2 text-[11px] text-zinc-500">
                  If prompted by Android, tap &ldquo;Install anyway&rdquo; / allow installs from your browser.
                </p>
              </div>

              {/* Windows / Desktop App Card */}
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="mb-2 flex items-center gap-2 font-semibold">
                  <Monitor className="h-5 w-5 text-purple-400" />
                  <span>Windows / PC Desktop App</span>
                </div>
                <p className="mb-3 text-xs text-zinc-400">
                  Installs directly from Chrome or Edge with a Windows Start Menu &amp; taskbar icon—no .exe required.
                </p>
                <button
                  onClick={handleWindowsInstall}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-500 transition"
                >
                  {installed ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Installed on Desktop
                    </>
                  ) : (
                    <>
                      <Monitor className="h-4 w-4" />
                      Install Desktop App
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
