import { useCallback, useEffect, useState } from "react";

export interface ApiState<T> {
  data: T | undefined;
  error: Error | undefined;
  loading: boolean;
  reload: () => void;
}

/**
 * Runs an API loader on the client (the vault API is browser-friendly) and
 * re-runs it whenever `key` changes. Loaders are cached in `lib/api.ts`.
 */
export function useApi<T>(
  key: string | null,
  loader: () => Promise<T>,
): ApiState<T> {
  const [state, setState] = useState<{
    key: string | null;
    data?: T;
    error?: Error;
  }>({ key: null });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let alive = true;
    loader().then(
      (data) => alive && setState({ key, data }),
      (error: unknown) =>
        alive &&
        setState({
          key,
          error: error instanceof Error ? error : new Error(String(error)),
        }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, nonce]);

  const reload = useCallback(() => {
    setState({ key: null });
    setNonce((n) => n + 1);
  }, []);

  const fresh = state.key === key;
  return {
    data: fresh ? state.data : undefined,
    error: fresh ? state.error : undefined,
    loading: key !== null && (!fresh || (!state.data && !state.error)),
    reload,
  };
}
