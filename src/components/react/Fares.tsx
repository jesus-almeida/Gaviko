import { useEffect, useState } from "react";
import { Bus, History, Plus, Receipt, Save, Settings2, Trash2, User, Wallet } from "lucide-react";
import {
  DAYS, DEFAULT_CONFIG, defaultWeek, migrateConfig, totals,
  type Attendance, type Day, type Expense, type FareConfig, type WeekState,
} from "../../lib/fares";
import { formatDate, formatMoney, parseAmount, splitLatest, todayInCaracas } from "../../lib/rates";
import { isObject, read, write } from "../../lib/storage";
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

const isAmount = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;
const isConfig = (v: unknown) => isObject(v) && isAmount(v.ruta10) && isAmount(v.ruta10b) && isAmount(v.rutaUni);
const isExpenses = (v: unknown) =>
  Array.isArray(v) && v.every((e) => isObject(e) && typeof e.name === "string" && isAmount(e.amount));
const isWeeks = (v: unknown) =>
  Array.isArray(v) && v.every((w) => isObject(w) && typeof w.id === "string" && typeof w.date === "string" && isAmount(w.total));

function loadWeek(): WeekState {
  const saved = read<Partial<WeekState>>("state", {}, isObject);
  const week = defaultWeek();
  for (const day of DAYS) if (isObject(saved[day])) week[day] = { ...week[day], ...saved[day] };
  return week;
}

const ROUTES: [keyof FareConfig, string][] = [["ruta10", "Ruta 10"], ["ruta10b", "Ruta 10-B"], ["rutaUni", "Ruta Universidad"]];

export default function Fares() {
  const [ready, setReady] = useState(false);
  const [week, setWeek] = useState<WeekState>(defaultWeek);
  const [config, setConfig] = useState<FareConfig>(DEFAULT_CONFIG);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [weeks, setWeeks] = useState<SavedWeek[]>([]);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [saved, setSaved] = useState(false);
  const { latest } = useRates();

  useEffect(() => {
    setWeek(loadWeek());
    setConfig(migrateConfig(read("config", DEFAULT_CONFIG, isConfig)));
    setExpenses(read<Expense[]>("expenses", [], isExpenses));
    setWeeks(read<SavedWeek[]>("weekly_fares", [], isWeeks));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    write("state", week);
    write("config", config);
    write("expenses", expenses);
    write("weekly_fares", weeks);
  }, [ready, week, config, expenses, weeks]);

  const sum = totals(week, config, expenses);
  const usdRate = latest ? splitLatest(latest, todayInCaracas()).active.usd : null;
  const inUsd = (bs: number, rate = usdRate) => (rate ? `≈ $ ${formatMoney(bs / rate)}` : "");

  const setDay = (day: Day, patch: Partial<WeekState[Day]>) => {
    setSaved(false);
    setWeek((prev) => ({ ...prev, [day]: { ...prev[day], ...patch } }));
  };

  function addExpense(event: { preventDefault(): void }) {
    event.preventDefault();
    const value = parseAmount(amount);
    if (!name.trim() || !value) return;
    setExpenses([...expenses, { name: name.trim(), amount: value }]);
    setName("");
    setAmount("");
    setSaved(false);
  }

  function saveWeek() {
    setWeeks([{ id: crypto.randomUUID(), date: todayInCaracas(), usdRate, ...sum }, ...weeks]);
    setSaved(true);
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
                {expenses.map((expense, i) => (
                  <li key={`${i}-${expense.name}`} className="animate-pop flex items-center gap-2 rounded-2xl bg-accent-soft p-2 pl-3">
                    <span className="min-w-0 flex-1 truncate">{expense.name}</span>
                    <strong className="tabular-nums">{formatMoney(expense.amount)} Bs.</strong>
                    <button type="button" className="btn btn-icon" aria-label={`Borrar ${expense.name}`} onClick={() => setExpenses(expenses.filter((_, j) => j !== i))}>
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn mt-3 w-full" onClick={() => setExpenses([])}>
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
                    setSaved(false);
                    setConfig({ ...config, [key]: Math.max(0, Number(e.target.value) || 0) });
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
                      <button type="button" className="btn btn-icon" aria-label="Eliminar semana" onClick={() => setWeeks(weeks.filter((x) => x.id !== w.id))}>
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
