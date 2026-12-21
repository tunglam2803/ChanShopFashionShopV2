import { useState, useEffect, useCallback } from "react";
import api from "../api/axiosClient";

export function useData(url) {
  const [state, set] = useState({});
  const [version, reload] = useState(0);
  useEffect(() => {
    if (!url) return;
    const ctrl = new AbortController();
    api
      .get(url, { signal: ctrl.signal })
      .then((data) => set({ url, data, version }))
      .catch((error) => {
        if (!ctrl.signal.aborted)
          set({
            url,
            error: error.response?.data?.message || "Không tải được dữ liệu.",
            version,
          });
      });
    return () => ctrl.abort();
  }, [url, version]);
  const retry = useCallback(() => reload((n) => n + 1), []);
  return {
    ...(state.url === url && version === state.version ? state : {}),
    retry,
  };
}
