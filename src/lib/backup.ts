import { isObject } from "./storage";

export const DATA_KEYS = ["theme", "config", "state", "expenses", "calc_history", "weekly_fares"] as const;

export function createBackup(get: (key: string) => string | null): string {
  const data: Record<string, string> = {};
  for (const key of DATA_KEYS) {
    const value = get(key);
    if (value !== null) data[key] = value;
  }
  return JSON.stringify({ app: "gaviko", version: 1, data }, null, 2);
}

/** Valida el archivo completo antes de devolver nada: o se aplica entero o nada. */
export function parseBackup(text: string): [string, string][] {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("El archivo no es un respaldo válido.");
  }
  if (!isObject(file) || file.app !== "gaviko" || file.version !== 1 || !isObject(file.data)) {
    throw new Error("El archivo no es un respaldo de Gaviko.");
  }
  const data = file.data;
  return DATA_KEYS.filter((key) => key in data).map((key) => {
    const value = data[key];
    if (typeof value !== "string") throw new Error("El respaldo está dañado.");
    if (key !== "theme") {
      try {
        JSON.parse(value);
      } catch {
        throw new Error("El respaldo está dañado.");
      }
    }
    return [key, value];
  });
}
