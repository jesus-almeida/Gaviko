import { useState } from "react";
import { Bus, History, Plus, Receipt, Save, Settings2, Trash2, User, Wallet } from "lucide-react";
import {
  DAYS, DEFAULT_CONFIG, defaultWeek, totals,
  type Attendance, type Day, type Expense, type FareConfig, type WeekState,
} from "../../lib/fares";
import { formatDate, formatMoney, parseAmount, splitLatest, todayInCaracas } from "../../lib/rates";
import { isObject } from "../../lib/storage";
import { put, remove } from "../../lib/sync";
import { useSync } from "./useSync";
import { useRates } from "./useRates";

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

const ROUTES: [keyof FareConfig, string][] = [["ruta10", "Ruta 10"], ["ruta10b", "Ruta 10-B"], ["rutaUni", "Ruta Universidad"]];

export default function Fares() {
  const { ready, items } = useSync();
  const config = { ...DEFAULT_CONFIG, ...(items("fare_config")[0]?.data as Partial<FareConfig> | undefined) };
  const week = defaultWeek();
  const savedDays = (items("week_state")[0]?.data ?? {}) as Partial<WeekState>;
  for (const day of DAYS) if (isObject(savedDays[day])) week[day] = { ...week[day], ...savedDays[day] };
  const expenses = items("expense").sort(newest).map((i) => ({ id: i.id, ...(i.data as unknown as Expense) }));
  const weeks = items("week")
    .map((i) => ({ id: i.id, ...(i.data as unknown as Omit<SavedWeek, "id">) }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [savedKey, setSavedKey] = useState("");
  const { latest } = useRates();

  const sum = totals(week, config, expenses);
  const usdRate = latest ? splitLatest(latest, todayInCaracas()).active.usd : null;
  const inUsd = (bs: number, rate = usdRate) => (rate ? `≈ $ ${formatMoney(bs / rate)}` : "");

  const saved = savedKey === JSON.stringify(sum);
  const setDay = (day: Day, patch: Partial<WeekState[Day]>) =>
    put("week_state", "week_state", { ...week, [day]: { ...week[day], ...patch } });

  function addExpense(event: { preventDefault(): void }) {
    event.preventDefault();
    const value = parseAmount(amount);
    if (!name.trim() || !value) return;
    put("expense", crypto.randomUUID(), { name: name.trim(), amount: value });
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
            {DAYS.map((day) => (
              <li key={day} className="rounded-2xl bg-accent-soft p-3">
                <h3 className="mb-2 font-bold">{day}</h3>
                <label className="block text-sm font-semibold">
                  Verónica
                  <select className="field mt-1" value={week[day].veronica} onChange={(e) => setDay(day, { veronica: e.target.value as Attendance })}>
                    <option value="none">No asiste</option>
                    <option value="inces">Solo INCES</option>
                    <option value="uni">Solo Universidad</option>
                    <option value="both">INCES + Universidad</option>
                  </select>
                </label>
                <label className="mt-2 flex min-h-11 items-center justify-between text-sm font-semibold">
                  Gabriel asiste
                  <input type="checkbox" role="switch" className="size-6 accent-[var(--accent)]" checked={week[day].gabriel} onChange={(e) => setDay(day, { gabriel: e.target.checked })} />
                </label>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2 className="card-title"><Receipt size={20} aria-hidden="true" /> Gastos adicionales</h2>
          <form onSubmit={addExpense} className="grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
            <input className="field" placeholder="Descripción" aria-label="Descripción del gasto" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            <input className="field" placeholder="Monto Bs." aria-label="Monto en bolívares" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <button type="submit" className="btn btn-primary"><Plus size={18} aria-hidden="true" /> Agregar</button>
          </form>
          {expenses.length > 0 && (
            <>
              <ul className="mt-3 space-y-2">
                {expenses.map((expense) => (
                  <li key={expense.id} className="animate-pop flex items-center gap-2 rounded-2xl bg-accent-soft p-2 pl-3">
                    <span className="min-w-0 flex-1 truncate">{expense.name}</span>
                    <strong className="tabular-nums">{formatMoney(expense.amount)} Bs.</strong>
                    <button type="button" className="btn btn-icon" aria-label={`Borrar ${expense.name}`} onClick={() => remove(expense.id)}>
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn mt-3 w-full" onClick={() => expenses.forEach((e) => remove(e.id))}>
                <Trash2 size={18} aria-hidden="true" /> Borrar todos los gastos
              </button>
            </>
          )}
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
            {([["Verónica", sum.veronica], ["Gabriel", sum.gabriel]] as const).map(([who, value]) => (
              <div key={who} className="flex items-center justify-between gap-2 rounded-2xl bg-accent-soft p-3">
                <dt className="flex items-center gap-2 font-semibold"><User size={17} aria-hidden="true" /> {who}</dt>
                <dd className="text-right tabular-nums">
                  <strong>{formatMoney(value)} Bs.</strong>
                  <span className="block text-xs text-muted">{inUsd(value)}</span>
                </dd>
              </div>
            ))}
          </dl>
          <button type="button" className="btn btn-primary mt-3 w-full" disabled={!ready || saved || sum.total === 0} onClick={saveWeek}>
            <Save size={18} aria-hidden="true" /> {saved ? "Semana guardada" : "Guardar semana"}
          </button>
        </section>

        <details className="card">
          <summary className="card-title !mb-0"><Settings2 size={20} aria-hidden="true" /> Tarifas</summary>
          <div className="mt-4 space-y-3">
            {ROUTES.map(([key, label]) => (
              <label key={key} className="block text-sm font-semibold">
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
          {weeks.length === 0 && <p className="text-muted">Guarda una semana para verla aquí.</p>}
          {months.map((month) => {
            const list = weeks.filter((w) => w.date.startsWith(month));
            return (
              <div key={month} className="mb-3">
                <h3 className="flex justify-between gap-2 font-bold">
                  <span>{formatDate(`${month}-01`, { month: "long", year: "numeric" })}</span>
                  <span className="tabular-nums">{formatMoney(list.reduce((s, w) => s + w.total, 0))} Bs.</span>
                </h3>
                <ul className="mt-1 space-y-2">
                  {list.map((w) => (
                    <li key={w.id} className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between gap-2 text-sm tabular-nums">
                          <span>{formatDate(w.date, { day: "numeric", month: "short" })}</span>
                          <span>{formatMoney(w.total)} Bs. <span className="text-muted">{inUsd(w.total, w.usdRate)}</span></span>
                        </div>
                        <progress className="h-2 w-full accent-[var(--accent)]" max={highest} value={w.total} />
                      </div>
                      <button type="button" className="btn btn-icon" aria-label="Eliminar semana" onClick={() => remove(w.id)}>
                        <Trash2 size={17} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
