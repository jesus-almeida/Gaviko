import { describe, expect, it } from "vitest";
import { createBackup, parseBackup } from "./backup";

describe("respaldo", () => {
  const store: Record<string, string> = { theme: "dark", sync_items: "{}", live_rates: "{}" };

  it("exporta solo los datos de la app y los recupera", () => {
    const text = createBackup((key) => store[key] ?? null);
    expect(parseBackup(text)).toEqual([["theme", "dark"], ["sync_items", "{}"]]);
  });
  it.each([
    "no es json",
    "{}",
    '{"app":"otra","version":1,"data":{}}',
    '{"app":"gaviko","version":1,"data":{"sync_items":"{rota"}}',
    '{"app":"gaviko","version":1,"data":{"calc_history":5}}',
  ])("rechaza %s", (text) => expect(() => parseBackup(text)).toThrow());
  it("ignora claves desconocidas", () => {
    expect(parseBackup('{"app":"gaviko","version":1,"data":{"token":"x"}}')).toEqual([]);
  });
});
