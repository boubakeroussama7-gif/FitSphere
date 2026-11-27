import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Run an async loader and expose { data, loading, error, reload }.
 * The loader re-runs whenever `deps` change; stale responses are ignored.
 */
export function useAsync(loader, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const seq = useRef(0);

  const run = useCallback(() => {
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.resolve()
      .then(loader)
      .then((data) => {
        if (id === seq.current) setState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (id === seq.current) setState((s) => ({ data: s.data, loading: false, error }));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    run();
  }, [run]);

  return { ...state, reload: run, setData: (data) => setState((s) => ({ ...s, data })) };
}
