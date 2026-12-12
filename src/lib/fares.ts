import { isObject } from "./storage";

export const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"] as const;
export type Day = (typeof DAYS)[number];
export const PEOPLE = { veronica: "Verónica", gabriel: "Gabriel" } as const;
export type Person = keyof typeof PEOPLE;
export type Place = "inces" | "trabajo" | "uni";

export interface FareConfig {
  ruta10: number;
  ruta10b: number;
  rutaUni: number;
  comision: number;
}
export interface DayState {
  veronica: { inces: boolean; trabajo: boolean; uni: boolean };
  gabriel: { trabajo: boolean; uni: boolean };
}
export type WeekState = Record<Day, DayState>;
export interface Expense {
  name: string;
  amount: number;
  who?: Person;
}

export const DEFAULT_CONFIG: FareConfig = { ruta10: 330, ruta10b: 330, rutaUni: 150, comision: 14 };
/** El Pago Móvil cobra un mínimo fijo o este porcentaje, lo que sea mayor. */
const FEE_RATE = 0.003;
export const fee = (amount: number, minimum: number) => Math.max(minimum, amount * FEE_RATE);

/** Lee un día guardado; convierte también el formato anterior (selector e interruptor). */
export function normalizeDay(raw: unknown): DayState {
  const day = isObject(raw) ? raw : {};
  const v = day.veronica;
  const g = day.gabriel;
  const vero = isObject(v) ? v : { inces: v === "inces" || v === "both", uni: v === "uni" || v === "both" };
  const gabo = isObject(g) ? g : { uni: g === true };
  const inces = vero.inces === true;
  return {
    veronica: { inces, trabajo: !inces && vero.trabajo === true, uni: vero.uni === true },
    gabriel: { trabajo: gabo.trabajo === true, uni: gabo.uni === true },
  };
}

export const defaultWeek = (): WeekState =>
  Object.fromEntries(DAYS.map((day) => [day, normalizeDay(undefined)])) as WeekState;

/** Marca o desmarca un destino. Verónica no puede ir al INCES y al trabajo el mismo día. */
export function setPlace(day: DayState, person: Person, place: Place, value: boolean): DayState {
  const next: Record<string, boolean> = { ...day[person], [place]: value };
  if (person === "veronica" && value && place === "inces") next.trabajo = false;
  if (person === "veronica" && value && place === "trabajo") next.inces = false;
  return { ...day, [person]: next };
}

/** El precio de cada pasaje del día (cada uno es un Pago Móvil). */
export function dayTrips({ veronica: v, gabriel: g }: DayState, { ruta10, ruta10b, rutaUni }: FareConfig) {
  const uni = [ruta10b, rutaUni];
  // Verónica: el trabajo tiene transporte; el INCES es ida y vuelta.
  const veronica = [...(v.inces ? [ruta10, ruta10] : []), ...(v.uni ? uni : [])];
  // Gabriel: del trabajo a la universidad solo paga Ruta Universidad y vuelve con transporte.
  const gabriel = g.trabajo ? [ruta10, g.uni ? rutaUni : ruta10] : g.uni ? uni : [];
  const paid = (amount: number) => amount > 0;
  return { veronica: veronica.filter(paid), gabriel: gabriel.filter(paid) };
}

export const sumOf = (amounts: readonly number[]) => amounts.reduce((sum, n) => sum + n, 0);

export function totals(week: WeekState, config: FareConfig, expenses: readonly Expense[]) {
  const trips = DAYS.map((day) => dayTrips(week[day], config));
  const rides = {
    veronica: trips.flatMap((t) => t.veronica),
    gabriel: trips.flatMap((t) => t.gabriel),
  };
  const spent = (who: Person) => sumOf(expenses.filter((e) => e.who === who).map((e) => e.amount));
  const gastos = { veronica: spent("veronica"), gabriel: spent("gabriel") };
  const all = [...rides.veronica, ...rides.gabriel];
  const comisiones = sumOf(all.map((amount) => fee(amount, config.comision)));
  const extras = sumOf(expenses.map((e) => e.amount));
  return {
    veronica: sumOf(rides.veronica) + gastos.veronica,
    gabriel: sumOf(rides.gabriel) + gastos.gabriel,
    gastos,
    pagos: all.length,
    comisiones,
    extras,
    total: sumOf(all) + comisiones + extras,
  };
}
