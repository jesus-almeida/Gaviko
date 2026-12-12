import { describe, expect, it } from "vitest";
import { elapsed } from "./counter";
import { DEFAULT_CONFIG, defaultWeek, totals } from "./fares";
import { mergeItem, stamp } from "./items";
import { nextOccurrence } from "./events";
import { exifDate } from "./photos";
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

describe("sincronización", () => {
  const item = (updatedAt: string, text: string) => ({ id: "x", kind: "note" as const, data: { text }, updatedAt, deleted: false });

  it("gana el cambio más reciente aunque cambie el formato de la fecha", () => {
    const local = item("2026-12-12T10:00:00.000Z", "local");
    expect(mergeItem(local, item("2026-12-12T09:59:59+00:00", "viejo")).data.text).toBe("local");
    expect(mergeItem(local, item("2026-12-12T10:00:01+00:00", "nuevo")).data.text).toBe("nuevo");
    expect(mergeItem(undefined, local)).toBe(local);
  });
  it("un cambio local supera a la versión conocida aunque el reloj atrase", () => {
    const known = item("2026-12-12T10:00:00.000Z", "a");
    expect(stamp(known, Date.parse("2026-12-12T09:00:00Z"))).toBe("2026-12-12T10:00:00.001Z");
    expect(stamp(undefined, Date.parse("2026-12-12T09:00:00Z"))).toBe("2026-12-12T09:00:00.000Z");
  });
});

describe("fechas y fotos", () => {
  it("calcula la próxima vez de una fecha anual", () => {
    expect(nextOccurrence("2024-11-27", true, "2026-11-27")).toEqual({ date: "2026-11-27", days: 0, years: 2 });
    expect(nextOccurrence("2024-11-27", true, "2026-12-12")).toEqual({ date: "2027-11-27", days: 350, years: 3 });
    expect(nextOccurrence("2024-02-29", true, "2027-01-01").date).toBe("2027-02-28");
    expect(nextOccurrence("2027-03-01", true, "2026-12-12")).toEqual({ date: "2027-03-01", days: 79, years: 0 });
    expect(nextOccurrence("2026-12-10", false, "2026-12-12").days).toBe(-2);
  });
  it("lee la fecha EXIF de una foto", () => {
    expect(exifDate("\xff\xd8Exif\x002026:05:02 18:30:00\x00")).toBe("2026-05-02");
    expect(exifDate("sin metadatos 0000:00:00 00:00:00")).toBeNull();
  });
});
