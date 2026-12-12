import { describe, expect, it } from "vitest";
import { elapsed } from "./counter";
import { DEFAULT_CONFIG, defaultWeek, migrateConfig, totals } from "./fares";
import { parseAmount, splitLatest, todayInCaracas } from "./rates";

describe("pasajes", () => {
  it("usa las tarifas nuevas", () => {
    expect(DEFAULT_CONFIG).toEqual({ ruta10: 330, ruta10b: 330, rutaUni: 150 });
  });
  it("calcula la semana por defecto más los gastos", () => {
    // Verónica: 4 × (660 + 480) + 660 = 5220; Gabriel: 5 × 480 = 2400
    expect(totals(defaultWeek(), DEFAULT_CONFIG, [{ name: "a", amount: 80 }])).toEqual({
      veronica: 5220, gabriel: 2400, extras: 80, total: 7700,
    });
  });
  it("migra solo las tarifas antiguas sin personalizar", () => {
    expect(migrateConfig({ ruta10: 140, ruta10b: 140, rutaUni: 70 })).toEqual(DEFAULT_CONFIG);
    const custom = { ruta10: 140, ruta10b: 200, rutaUni: 70 };
    expect(migrateConfig(custom)).toEqual(custom);
  });
});

describe("tasas", () => {
  const latest = {
    current: { date: "2026-12-15", usd: 939.5, eur: 1013 },
    previous: { date: "2026-12-11", usd: 939.3, eur: 1014 },
  };
  it("un sábado rige la anterior y la nueva queda como próxima", () => {
    const split = splitLatest(latest, "2026-12-12");
    expect(split.active.date).toBe("2026-12-11");
    expect(split.next?.date).toBe("2026-12-15");
  });
  it("llegada la fecha valor rige la actual", () => {
    const split = splitLatest(latest, "2026-12-15");
    expect(split.active.date).toBe("2026-12-15");
    expect(split.before?.date).toBe("2026-12-11");
    expect(split.next).toBeNull();
  });
  it("calcula el día en Caracas", () => {
    expect(todayInCaracas(new Date("2026-12-12T03:00:00Z"))).toBe("2026-12-11");
  });
  it.each([
    ["1.234,56", 1234.56], ["1234.56", 1234.56], ["12,5", 12.5], [" 7 ", 7], [".5", 0.5],
    ["", null], ["-3", null], ["abc", null], ["1e5", null],
  ])("interpreta %j", (text, expected) => expect(parseAmount(text)).toBe(expected));
});

describe("contador", () => {
  const at = (iso: string) => new Date(iso);
  it("cuenta años, meses y días exactos", () => {
    const start = new Date(2024, 10, 27, 10, 0, 0);
    expect(elapsed(start, new Date(2026, 11, 12, 11, 30, 5))).toEqual({
      years: 2, months: 0, days: 15, hours: 1, minutes: 30, seconds: 5,
    });
    expect(elapsed(start, new Date(2025, 2, 1, 10, 0, 0))).toMatchObject({ years: 0, months: 3, days: 2 });
  });
  it("antes de la hora de inicio no suma el día", () => {
    const start = new Date(2024, 10, 27, 10, 0, 0);
    expect(elapsed(start, new Date(2024, 11, 27, 9, 0, 0))).toMatchObject({ months: 0, days: 29, hours: 23 });
  });
  it("no devuelve negativos con fechas anteriores al inicio", () => {
    expect(elapsed(at("2026-01-01T00:00:00Z"), at("2026-01-01T00:00:00Z")).seconds).toBe(0);
  });
});
