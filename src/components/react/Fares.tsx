import { useState } from "react";
import {
  Briefcase, Bus, Check, GraduationCap, History, Landmark, Plus, Receipt, Save, School, Settings2, Trash2, User, Wallet,
} from "lucide-react";
import {
  DAYS, DEFAULT_CONFIG, PEOPLE, dayTrips, defaultWeek, normalizeDay, setPlace, sumOf, totals,
  type Expense, type FareConfig, type Person, type Place, type WeekState,
} from "../../lib/fares";
import { formatDate, formatMoney, parseAmount, splitLatest, todayInCaracas } from "../../lib/rates";
import { currentPerson, put, remove } from "../../lib/sync";
import { useSync } from "./useSync";
import { useRates } from "./useRates";
import Collapse from "./Collapse";
import MotionList from "./MotionList";
import Segmented from "./Segmented";
import SwapIcon from "./SwapIcon";

interface SavedWeek {
  id: string;
  date: string;
  total: number;
  veronica: number;
  gabriel: number;
  extras: number;
  usdRate: number | null;
}

const newest = (a: { updatedAt: string }, b: { updatedAt: string }) => b.updatedAt.localeCompare(a.updatedAt);

const FARES: [keyof FareConfig, string][] = [
  ["ruta10", "Ruta 10"],
  ["ruta10b", "Ruta 10-B"],
  ["rutaUni", "Ruta Universidad"],
  ["comision", "Comisión por Pago Móvil"],
];

const PLACES = {
  inces: { label: "INCES", Icon: School },
  trabajo: { label: "Trabajo", Icon: Briefcase },
  uni: { label: "Universidad", Icon: GraduationCap },
} as const;

// Las columnas quedan alineadas: Gabriel no va al INCES.
const CHOICES: [Person, Place[]][] = [["veronica", ["inces", "trabajo", "uni"]], ["gabriel", ["trabajo", "uni"]]];

export default function Fares() {
  const { ready, items } = useSync();
  const config = { ...DEFAULT_CONFIG, ...(items("fare_config")[0]?.data as Partial<FareConfig> | undefined) };
  const week = defaultWeek();
  const savedDays = (items("week_state")[0]?.data ?? {}) as Partial<WeekState>;
  for (const day of DAYS) week[day] = normalizeDay(savedDays[day]);
  const expenses = items("expense").sort(newest).map((i) => ({ id: i.id, ...(i.data as unknown as Expense) }));
  const weeks = items("week")
    .map((i) => ({ id: i.id, ...(i.data as unknown as Omit<SavedWeek, "id">) }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [savedKey, setSavedKey] = useState("");
  const [chosen, setChosen] = useState<Person>("veronica");
  const { latest } = useRates();
  const me = ready ? currentPerson() : null;

  const sum = totals(week, config, expenses);
  const usdRate = latest ? splitLatest(latest, todayInCaracas()).active.usd : null;
  const inUsd = (bs: number, rate = usdRate) => (rate ? `≈ $ ${formatMoney(bs / rate)}` : "");

  const saved = savedKey === JSON.stringify(sum);

  function addExpense(event: { preventDefault(): void }) {
    event.preventDefault();
    const value = parseAmount(amount);
    if (!name.trim() || !value) return;
    put("expense", crypto.randomUUID(), { name: name.trim(), amount: value, who: me ?? chosen });
    setName("");
    setAmount("");
  }

  function saveWeek() {
    put("week", crypto.randomUUID(), { date: todayInCaracas(), usdRate, ...sum });
    setSavedKey(JSON.stringify(sum));
  }

  const months = [...new Set(weeks.map((w) => w.date.slice(0, 7)))];
  const highest = Math.max(1, ...weeks.map((w) => w.total));

  return (
    <div className="page-grid stagger lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="grid min-w-0 gap-4">
        <section className="card">
          <h2 className="card-title"><Bus size={20} aria-hidden="true" /> Semana</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {DAYS.map((day) => {
              const trips = dayTrips(week[day], config);
              const rides = [...trips.veronica, ...trips.gabriel];
              const summary = rides.length
                ? `${rides.length} ${rides.length === 1 ? "pasaje" : "pasajes"} · ${formatMoney(sumOf(rides))} Bs.`
                : "Sin pasajes";
              return (
                <li key={day} className="rounded-2xl bg-accent-soft p-3">
                  <h3 className="flex flex-wrap items-baseline justify-between gap-x-2 font-bold">
                    {day}
                    <span key={summary} className={`animate-pop text-xs font-semibold tabular-nums ${rides.length ? "text-accent" : "text-muted"}`}>
                      {summary}
                    </span>
                  </h3>
                  {CHOICES.map(([who, places]) => (
                    <fieldset key={who} className="mt-2" disabled={!ready}>
                      <legend className="mb-1 text-xs font-bold tracking-wide text-muted uppercase">{PEOPLE[who]}</legend>
                      <div className="grid grid-cols-3 gap-1.5">
                        {places.map((place) => {
                          const { label, Icon } = PLACES[place];
                          const checked = (week[day][who] as Record<string, boolean>)[place] ?? false;
                          return (
                            <label key={place} className={`relative block ${who === "gabriel" && place === "trabajo" ? "col-start-2" : ""}`}>
                              <input
                                type="checkbox"
                                className="chip-input sr-only"
                                checked={checked}
                                onChange={(e) => put("week_state", "week_state", { ...week, [day]: setPlace(week[day], who, place, e.target.checked) })}
                              />
                              <span className="chip">
                                <Icon size={18} aria-hidden="true" />
                                {label}
                                <Check className="chip-check" size={12} strokeWidth={3.5} aria-hidden="true" />
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ))}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card">
          <h2 className="card-title"><Receipt size={20} aria-hidden="true" /> Gastos adicionales</h2>
          {ready && !me && (
            <Segmented label="Quién agrega el gasto" className="mb-2">
              {(Object.keys(PEOPLE) as Person[]).map((who) => (
                <button key={who} type="button" aria-pressed={chosen === who} onClick={() => setChosen(who)}>{PEOPLE[who]}</button>
              ))}
            </Segmented>
          )}
          <form onSubmit={addExpense} className="grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
            <input className="field" placeholder="Descripción" aria-label="Descripción del gasto" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            <input className="field" placeholder="Monto Bs." aria-label="Monto en bolívares" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <button type="submit" className="btn btn-primary"><Plus size={18} aria-hidden="true" /> Agregar</button>
          </form>
          <MotionList className="grid gap-2 pt-3 data-empty:pt-0">
            {expenses.map((expense) => (
              <li key={expense.id} className="row flex items-center gap-2 p-2 pl-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{expense.name}</span>
                  {expense.who && <span className="text-xs font-semibold text-accent">{PEOPLE[expense.who]}</span>}
                </span>
                <strong className="tabular-nums">{formatMoney(expense.amount)} Bs.</strong>
                <button type="button" className="btn btn-icon" aria-label={`Borrar ${expense.name}`} onClick={() => remove(expense.id)}>
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </li>
            ))}
          </MotionList>
          <Collapse open={expenses.length > 0}>
            <button type="button" className="btn mt-3 w-full" onClick={() => expenses.forEach((e) => remove(e.id))}>
              <Trash2 size={18} aria-hidden="true" /> Borrar todos los gastos
            </button>
          </Collapse>
        </section>
      </div>

      <div className="grid min-w-0 gap-4">
        <section className="card">
          <h2 className="card-title"><Wallet size={20} aria-hidden="true" /> Total semanal</h2>
          <p key={sum.total} className="animate-pop text-4xl font-extrabold tabular-nums text-accent">
            {formatMoney(sum.total)} <span className="text-lg">Bs.</span>
          </p>
          <p className="min-h-6 text-muted tabular-nums">{inUsd(sum.total)}</p>
          <dl className="mt-3 space-y-2">
            {(Object.keys(PEOPLE) as Person[]).map((who) => (
              <div key={who} className="flex items-center justify-between gap-2 rounded-2xl bg-accent-soft p-3">
                <dt className="font-semibold">
                  <span className="flex items-center gap-2"><User size={17} aria-hidden="true" /> {PEOPLE[who]}</span>
                  {sum.gastos[who] > 0 && <span className="block text-xs font-normal text-muted">incluye {formatMoney(sum.gastos[who])} Bs. en gastos</span>}
                </dt>
                <dd className="flex-none text-right tabular-nums">
                  <strong>{formatMoney(sum[who])} Bs.</strong>
                  <span className="block text-xs text-muted">{inUsd(sum[who])}</span>
                </dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-2 px-3 text-sm">
              <dt className="flex items-center gap-2">
                <Landmark size={16} aria-hidden="true" />
                <span>Comisiones Pago Móvil <span className="block text-xs text-muted">{sum.pagos} {sum.pagos === 1 ? "pago" : "pagos"}</span></span>
              </dt>
              <dd className="tabular-nums"><strong>{formatMoney(sum.comisiones)} Bs.</strong></dd>
            </div>
            {sum.extras > sum.gastos.veronica + sum.gastos.gabriel && (
              <div className="flex justify-between gap-2 px-3 text-sm">
                <dt>Otros gastos</dt>
                <dd className="tabular-nums"><strong>{formatMoney(sum.extras - sum.gastos.veronica - sum.gastos.gabriel)} Bs.</strong></dd>
              </div>
            )}
          </dl>
          <button type="button" className="btn btn-primary mt-3 w-full" disabled={!ready || saved || sum.total === 0} onClick={saveWeek}>
            <SwapIcon on={saved} from={Save} to={Check} /> {saved ? "Semana guardada" : "Guardar semana"}
          </button>
        </section>

        <details className="card">
          <summary className="card-title !mb-0"><Settings2 size={20} aria-hidden="true" /> Tarifas</summary>
          <div className="mt-4 space-y-3">
            {FARES.map(([key, label]) => (
              <label key={key} className={`block text-sm font-semibold ${key === "comision" ? "border-t border-line pt-3" : ""}`}>
                {label} (Bs.)
                <input
                  className="field mt-1"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={config[key]}
                  onChange={(e) => {
                    put("fare_config", "fare_config", { ...config, [key]: Math.max(0, Number(e.target.value) || 0) });
                  }}
                />
              </label>
            ))}
          </div>
        </details>

        <section className="card">
          <h2 className="card-title"><History size={20} aria-hidden="true" /> Historial semanal</h2>
          <Collapse open={ready && !weeks.length}><p className="text-muted">Guarda una semana para verla aquí.</p></Collapse>
          <MotionList as="div">
            {months.map((month) => {
              const list = weeks.filter((w) => w.date.startsWith(month));
              return (
                <div key={month} className="mb-3">
                  <h3 className="flex justify-between gap-2 font-bold">
                    <span>{formatDate(`${month}-01`, { month: "long", year: "numeric" })}</span>
                    <span className="tabular-nums">{formatMoney(list.reduce((s, w) => s + w.total, 0))} Bs.</span>
                  </h3>
                  <MotionList className="mt-1 grid gap-2">
                    {list.map((w) => (
                      <li key={w.id} className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between gap-2 text-sm tabular-nums">
                            <span>{formatDate(w.date, { day: "numeric", month: "short" })}</span>
                            <span>{formatMoney(w.total)} Bs. <span className="text-muted">{inUsd(w.total, w.usdRate)}</span></span>
                          </div>
                          <div className="bar mt-1" aria-hidden="true"><span style={{ width: `${(w.total / highest) * 100}%` }} /></div>
                        </div>
                        <button type="button" className="btn btn-icon" aria-label="Eliminar semana" onClick={() => remove(w.id)}>
                          <Trash2 size={17} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </MotionList>
                </div>
              );
            })}
          </MotionList>
        </section>
      </div>
    </div>
  );
}
