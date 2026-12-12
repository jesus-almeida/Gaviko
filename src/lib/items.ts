export const KINDS = ["week", "expense", "fare_config", "week_state", "event", "note", "photo"] as const;
export type Kind = (typeof KINDS)[number];

export interface Item {
  id: string;
  kind: Kind;
  data: Record<string, unknown>;
  updatedAt: string;
  deleted: boolean;
}

/** Gana el cambio más reciente; en empate, el que llega. */
export function mergeItem(current: Item | undefined, incoming: Item): Item {
  return !current || Date.parse(incoming.updatedAt) >= Date.parse(current.updatedAt) ? incoming : current;
}

/** Un cambio local siempre es posterior a la versión que ya se conocía, aunque el reloj atrase. */
export function stamp(current: Item | undefined, now = Date.now()): string {
  const previous = current ? Date.parse(current.updatedAt) + 1 : 0;
  return new Date(Math.max(now, previous)).toISOString();
}
