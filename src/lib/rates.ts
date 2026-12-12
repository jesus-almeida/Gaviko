const BASE = "https://rates.dolarvzla.com/bcv";

export interface DayRate {
  /** Fecha valor en formato AAAA-MM-DD. */
  date: string;
  usd: number;
  eur: number;
}

export interface Latest {
  current: DayRate;
  previous: DayRate;
}

export const isDayRate = (v: unknown): v is DayRate => {
  const r = v as DayRate | null;
  return (
    !!r &&
    typeof r.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
    Number.isFinite(r.usd) && r.usd > 0 &&
    Number.isFinite(r.eur) && r.eur > 0
  );
};

export const isLatest = (v: unknown): v is Latest => {
  const l = v as Latest | null;
  return !!l && isDayRate(l.current) && isDayRate(l.previous);
};

async function getJson(path: string): Promise<unknown> {
  const response = await fetch(`${BASE}/${path}`, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export async function fetchLatest(): Promise<Latest> {
  const data = await getJson("current.json");
  if (!isLatest(data)) throw new Error("Respuesta no válida");
  return data;
}

export async function fetchDates(): Promise<string[]> {
  const data = await getJson("available-dates.json");
  if (!Array.isArray(data)) throw new Error("Respuesta no válida");
  return data.filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d));
}

export async function fetchDay(date: string): Promise<DayRate> {
  const [y, m, d] = date.split("-").map(Number);
  const data = await getJson(`${y}/${m}/${d}.json`);
  if (!isDayRate(data)) throw new Error("Respuesta no válida");
  return data;
}

async function fetchMonth(year: number, month: number): Promise<DayRate[]> {
  const data = await getJson(`${year}/${month}/list.json`);
  return Array.isArray(data) ? data.filter(isDayRate) : [];
}

/** Las últimas `count` tasas publicadas, de la más antigua a la más reciente. */
export async function fetchRecent(count: number, from: string): Promise<DayRate[]> {
  let [year, month] = from.split("-").map(Number) as [number, number];
  let rates: DayRate[] = [];
  for (let i = 0; i < 4 && rates.length < count; i++) {
    rates = rates.concat(await fetchMonth(year, month).catch(() => []));
    month -= 1;
    if (month === 0) [year, month] = [year - 1, 12];
  }
  return rates.sort((a, b) => a.date.localeCompare(b.date)).slice(-count);
}

/** Fecha de hoy en Venezuela (AAAA-MM-DD), sin depender de la zona del dispositivo. */
export function todayInCaracas(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Caracas" }).format(now);
}

/**
 * El BCV publica la tasa antes de su fecha valor. Devuelve la que rige hoy
 * y, si ya se publicó una posterior, la próxima.
 */
export function splitLatest(latest: Latest, today: string): { active: DayRate; before: DayRate | null; next: DayRate | null } {
  const { current, previous } = latest;
  if (current.date > today && previous.date <= today) {
    return { active: previous, before: null, next: current };
  }
  return { active: current, before: previous, next: null };
}

export const variation = (now: number, before: number) => ((now - before) / before) * 100;

const money = new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatMoney = (n: number) => money.format(n);

export function formatDate(date: string, options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", year: "numeric" }): string {
  const text = new Intl.DateTimeFormat("es-VE", { ...options, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Interpreta "1.234,56", "1234.56" o "1234,5". Devuelve null si no es un monto válido. */
export function parseAmount(text: string): number | null {
  let clean = text.trim().replace(/\s/g, "");
  if (clean.includes(",")) clean = clean.replace(/\./g, "").replace(",", ".");
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}
