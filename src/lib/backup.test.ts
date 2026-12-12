import { describe, expect, it } from "vitest";
import { createBackup, parseBackup } from "./backup";

describe("respaldo", () => {
  const store: Record<string, string> = { theme: "dark", expenses: "[]", live_rates: "{}" };

  it("exporta solo los datos de la app y los recupera", () => {
    const text = createBackup((key) => store[key] ?? null);
    expect(parseBackup(text)).toEqual([["theme", "dark"], ["expenses", "[]"]]);
  });
  it.each([
    "no es json",
    "{}",
    '{"app":"otra","version":1,"data":{}}',
    '{"app":"gaviko","version":1,"data":{"config":"{rota"}}',
    '{"app":"gaviko","version":1,"data":{"state":5}}',
  ])("rechaza %s", (text) => expect(() => parseBackup(text)).toThrow());
  it("ignora claves desconocidas", () => {
    expect(parseBackup('{"app":"gaviko","version":1,"data":{"token":"x"}}')).toEqual([]);
  });
});
