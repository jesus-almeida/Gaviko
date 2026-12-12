import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, dayTrips, defaultWeek, fee, normalizeDay, setPlace, sumOf, totals, type DayState } from "./fares";

const day = (veronica: Partial<DayState["veronica"]> = {}, gabriel: Partial<DayState["gabriel"]> = {}) =>
  normalizeDay({ veronica, gabriel });
const cost = (state: DayState) => {
  const { veronica, gabriel } = dayTrips(state, DEFAULT_CONFIG);
  return { veronica: [veronica.length, sumOf(veronica)], gabriel: [gabriel.length, sumOf(gabriel)] };
};

describe("pasajes", () => {
  it("usa las tarifas y la comisión base", () => {
    expect(DEFAULT_CONFIG).toEqual({ ruta10: 330, ruta10b: 330, rutaUni: 150, comision: 14 });
  });
  it.each([
    ["INCES: ida y vuelta", { inces: true }, [2, 660]],
    ["Universidad", { uni: true }, [2, 480]],
    ["Trabajo: tiene transporte", { trabajo: true }, [0, 0]],
    ["Trabajo y Universidad", { trabajo: true, uni: true }, [2, 480]],
    ["INCES y Universidad", { inces: true, uni: true }, [4, 1140]],
    ["nada marcado", {}, [0, 0]],
  ])("Verónica · %s", (_, places, expected) => {
    expect(cost(day(places)).veronica).toEqual(expected);
  });
  it.each([
    ["Trabajo: ida y vuelta", { trabajo: true }, [2, 660]],
    ["Universidad", { uni: true }, [2, 480]],
    ["Trabajo y Universidad", { trabajo: true, uni: true }, [2, 480]],
    ["nada marcado", {}, [0, 0]],
  ])("Gabriel · %s", (_, places, expected) => {
    expect(cost(day({}, places)).gabriel).toEqual(expected);
  });
  it("INCES y Trabajo se excluyen", () => {
    const work = setPlace(day(), "veronica", "trabajo", true);
    const inces = setPlace(work, "veronica", "inces", true);
    expect(inces.veronica).toEqual({ inces: true, trabajo: false, uni: false });
    expect(setPlace(inces, "veronica", "trabajo", true).veronica).toEqual({ inces: false, trabajo: true, uni: false });
  });
  it("la comisión es el mínimo o el 0,30 %", () => {
    expect(fee(330, 14)).toBe(14);
    expect(fee(10000, 14)).toBe(30);
  });
  it("convierte la semana guardada con el formato anterior", () => {
    expect(normalizeDay({ veronica: "both", gabriel: true })).toEqual(day({ inces: true, uni: true }, { uni: true }));
    expect(normalizeDay({ veronica: "none", gabriel: false })).toEqual(day());
    expect(normalizeDay({ veronica: { inces: true, trabajo: true } }).veronica.trabajo).toBe(false);
  });
  it("una semana sin marcar no cuesta nada", () => {
    expect(totals(defaultWeek(), DEFAULT_CONFIG, []).total).toBe(0);
  });
  it("suma comisiones y cada gasto solo a quien lo agregó", () => {
    const week = { ...defaultWeek(), Lunes: day({ inces: true }, { trabajo: true }) };
    expect(totals(week, DEFAULT_CONFIG, [{ name: "a", amount: 80, who: "veronica" }, { name: "b", amount: 20 }])).toEqual({
      veronica: 740, gabriel: 660, gastos: { veronica: 80, gabriel: 0 }, pagos: 4, comisiones: 56, extras: 100, total: 1476,
    });
  });
});
