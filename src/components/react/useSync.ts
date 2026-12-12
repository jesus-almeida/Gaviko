import { useSyncExternalStore } from "react";
import { getItems, getStatus, getVersion, subscribe } from "../../lib/sync";
import type { Item, Kind } from "../../lib/items";

/** Vuelve a renderizar cuando cambian los datos, propios o de la otra persona. */
export function useSync() {
  const version = useSyncExternalStore(subscribe, getVersion, () => -1);
  const ready = version >= 0;
  return {
    ready,
    status: ready ? getStatus() : ("local" as const),
    items: (kind: Kind): Item[] => (ready ? getItems(kind) : []),
  };
}
