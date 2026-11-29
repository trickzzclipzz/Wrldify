import { useEffect, useState } from "react";

const APK_URL = "https://github.com/trickzzclipzz/Wrldify/releases/download/latest/app-debug.apk";

export function DownloadAppOverlay() {
  const [open, setOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  const isNativeApp =
    typeof window !== "undefined" &&
    Boolean((window as any).Capacitor?.isNativePlatform?.());

  useEffect(() => {
    if (window.location.pathname === "/download" || window.location.hash === "#download") {
      window.history.replaceState({}, "", "/");
      setOpen(true);
    }
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  if (isNativeApp) return null;

  const handleWindowsInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } else {
      alert("In Chrome or Edge on Windows/PC, click the Install icon in the right side of the address bar (or Menu -> Save and share -> Install Wrldify).");
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{
          position: "fixed",
          bottom: "84px",
          right: "16px",
          zIndex: 99999,
          backgroundColor: "#9333ea",
          color: "#ffffff",
          padding: "10px 16px",
          borderRadius: "9999px",
          fontWeight: 700,
          fontSize: "13px",
          border: "1px solid rgba(255,255,255,0.2)",
          boxShadow: "0 8px 24px rgba(0,0,0,0.6)",
          cursor: "pointer",
        }}
      >
        ⬇ Get App
      </button>

      {open && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100000,
            backgroundColor: "rgba(0,0,0,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              backgroundColor: "#09090b",
              border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "16px",
              padding: "24px",
              width: "100%",
              maxWidth: "400px",
              color: "#ffffff",
              position: "relative",
            }}
          >
            <button
              onClick={() => setOpen(false)}
              style={{
                position: "absolute",
                top: "14px",
                right: "16px",
                background: "transparent",
                border: "none",
                color: "#a1a1aa",
                fontSize: "20px",
                cursor: "pointer",
              }}
            >
              ✕
            </button>

            <h2 style={{ fontSize: "20px", fontWeight: 700, marginBottom: "4px" }}>
              Download Wrldify
            </h2>
            <p style={{ fontSize: "12px", color: "#a1a1aa", marginBottom: "18px" }}>
              Install on Android (.APK) or Windows/PC
            </p>

            <div style={{ backgroundColor: "rgba(255,255,255,0.06)", borderRadius: "12px", padding: "14px", marginBottom: "12px" }}>
              <div style={{ fontWeight: 600, marginBottom: "6px" }}>📱 Android App (.APK)</div>
              <p style={{ fontSize: "12px", color: "#a1a1aa", marginBottom: "10px" }}>
                Standalone Android app with custom icon &amp; offline caching.
              </p>
              <a
                href={APK_URL}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "block",
                  textAlign: "center",
                  backgroundColor: "#10b981",
                  color: "#000000",
                  fontWeight: 700,
                  fontSize: "14px",
                  padding: "10px",
                  borderRadius: "8px",
                  textDecoration: "none",
                }}
              >
                Download Android APK
              </a>
            </div>

            <div style={{ backgroundColor: "rgba(255,255,255,0.06)", borderRadius: "12px", padding: "14px" }}>
              <div style={{ fontWeight: 600, marginBottom: "6px" }}>💻 Windows / PC App</div>
              <p style={{ fontSize: "12px", color: "#a1a1aa", marginBottom: "10px" }}>
                Installs straight from Chrome/Edge onto your Windows desktop.
              </p>
              <button
                onClick={handleWindowsInstall}
                style={{
                  width: "100%",
                  backgroundColor: "#9333ea",
                  color: "#ffffff",
                  fontWeight: 700,
                  fontSize: "14px",
                  padding: "10px",
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                Install Desktop App
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
