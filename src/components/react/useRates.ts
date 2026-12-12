import { useCallback, useEffect, useState } from "react";
import { fetchLatest, isLatest, type Latest } from "../../lib/rates";
import { isObject, read, write } from "../../lib/storage";

const KEY = "rates_v2";
export type RatesStatus = "loading" | "live" | "offline" | "error";

export function useRates() {
  const [latest, setLatest] = useState<Latest | null>(null);
  const [status, setStatus] = useState<RatesStatus>("loading");

  const refresh = useCallback(async () => {
    setStatus("loading");
    try {
      const data = await fetchLatest();
      setLatest(data);
      setStatus("live");
      write(KEY, { latest: data });
    } catch {
      const cached = read<{ latest: Latest } | null>(KEY, null, (v) => isObject(v) && isLatest(v.latest));
      setLatest(cached?.latest ?? null);
      setStatus(cached ? "offline" : "error");
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onOnline = () => void refresh();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [refresh]);

  return { latest, status, refresh };
}
