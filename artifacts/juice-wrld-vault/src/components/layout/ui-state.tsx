import { createContext, useContext, useMemo, useState } from "react";

export type RightPanel = "nowplaying" | "queue" | null;

interface UiValue {
  panel: RightPanel;
  setPanel: (p: RightPanel) => void;
  togglePanel: (p: Exclude<RightPanel, null>) => void;
  fullscreen: boolean;
  setFullscreen: (open: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
}

const UiContext = createContext<UiValue | null>(null);

export function UiProvider({ children }: { children: React.ReactNode }) {
  const [panel, setPanel] = useState<RightPanel>("nowplaying");
  const [fullscreen, setFullscreen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const value = useMemo(
    () => ({
      panel,
      setPanel,
      togglePanel: (p: Exclude<RightPanel, null>) =>
        setPanel((cur) => (cur === p ? null : p)),
      fullscreen,
      setFullscreen,
      sidebarCollapsed,
      setSidebarCollapsed,
    }),
    [panel, fullscreen, sidebarCollapsed],
  );
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi() {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error("useUi must be used inside UiProvider");
  return ctx;
}
