export const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"] as const;
export type Day = (typeof DAYS)[number];
export type Attendance = "none" | "inces" | "uni" | "both";

export interface FareConfig {
  ruta10: number;
  ruta10b: number;
  rutaUni: number;
}
export interface DayState {
  veronica: Attendance;
  gabriel: boolean;
}
export type WeekState = Record<Day, DayState>;
export interface Expense {
  name: string;
  amount: number;
}

export const DEFAULT_CONFIG: FareConfig = { ruta10: 330, ruta10b: 330, rutaUni: 150 };
const OLD_CONFIG: FareConfig = { ruta10: 140, ruta10b: 140, rutaUni: 70 };

/** Sube las tarifas antiguas guardadas; respeta las que se hayan personalizado. */
export function migrateConfig(saved: FareConfig): FareConfig {
  const isOld = (Object.keys(OLD_CONFIG) as (keyof FareConfig)[]).every((k) => saved[k] === OLD_CONFIG[k]);
  return isOld ? DEFAULT_CONFIG : saved;
}

export function defaultWeek(): WeekState {
  return Object.fromEntries(
    DAYS.map((day) => [day, { veronica: day === "Viernes" ? "inces" : "both", gabriel: true }]),
  ) as WeekState;
}

export function totals(week: WeekState, config: FareConfig, expenses: readonly Expense[]) {
  let veronica = 0;
  let gabriel = 0;
  for (const day of DAYS) {
    const { veronica: v, gabriel: g } = week[day];
    if (v === "inces" || v === "both") veronica += config.ruta10 * 2;
    if (v === "uni" || v === "both") veronica += config.ruta10b + config.rutaUni;
    if (g) gabriel += config.ruta10b + config.rutaUni;
  }
  const extras = expenses.reduce((sum, e) => sum + e.amount, 0);
  return { veronica, gabriel, extras, total: veronica + gabriel + extras };
}
