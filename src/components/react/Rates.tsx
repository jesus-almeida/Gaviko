import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarDays, DollarSign, Euro, PenLine, RefreshCw, Repeat } from "lucide-react";
import {
  fetchDates, fetchDay, formatDate, formatMoney, parseAmount, splitLatest, todayInCaracas, variation,
  type DayRate,
} from "../../lib/rates";
import { useRates } from "./useRates";
import Collapse from "./Collapse";
import CopyButton from "./CopyButton";
import Segmented from "./Segmented";
import RateCalendar from "./RateCalendar";

type Currency = "usd" | "eur" | "custom";
const STATUS = {
  loading: ["Actualizando…", "text-muted"],
  live: ["En vivo", "text-down"],
  offline: ["Sin conexión · guardada", "text-up"],
  error: ["No disponible", "text-up"],
} as const;

function Change({ now, before }: { now: number; before: number }) {
  const change = variation(now, before);
  const Icon = change >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-sm font-semibold ${change >= 0 ? "text-up" : "text-down"}`}>
      <Icon size={15} aria-hidden="true" />
      {change >= 0 ? "Sube" : "Baja"} {formatMoney(Math.abs(change))} %
    </span>
  );
}

/** Un monto del conversor listo para pegar en el banco: con coma y sin puntos de miles. */
function copyable(text: string): string | null {
  if (parseAmount(text) === null) return null;
  const plain = text.replace(/\s/g, "");
  return (plain.includes(",") ? plain.replaceAll(".", "") : plain.replace(".", ",")).replace(/,$/, "");
}

export default function Rates() {
  const { latest, status, refresh } = useRates();
  const [currency, setCurrency] = useState<Currency>("usd");
  const [custom, setCustom] = useState("1");
  const [input, setInput] = useState<{ side: "foreign" | "bs"; text: string }>({ side: "foreign", text: "1" });
  const [dates, setDates] = useState<string[]>([]);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [day, setDay] = useState<DayRate | null>(null);
  const [dayError, setDayError] = useState("");
  const [useDay, setUseDay] = useState(false);

  const split = latest ? splitLatest(latest, todayInCaracas()) : null;
  const other2 = split?.next ?? split?.before ?? null;

  async function openCalendar() {
    setCalendarOpen((value) => !value);
    if (dates.length) return;
    try {
      setDates(await fetchDates());
      setDayError("");
    } catch {
      setDayError("No se pudieron cargar las fechas. Revisa tu conexión.");
    }
  }

  async function pick(date: string) {
    setPicked(date);
    setDayError("");
    try {
      setDay(await fetchDay(date));
    } catch {
      setDay(null);
      setDayError("No se pudo cargar la tasa de ese día.");
    }
  }

  const source = useDay && day ? day : split?.active;
  const rate = currency === "custom" ? parseAmount(custom) : (source?.[currency] ?? null);
  const amount = parseAmount(input.text);
  const other =
    rate && amount !== null ? formatMoney(input.side === "foreign" ? amount * rate : amount / rate) : "";
  const foreign = input.side === "foreign" ? input.text : other;
  const bolivars = input.side === "bs" ? input.text : other;
  const [statusText, statusColor] = STATUS[status];
  const ForeignIcon = currency === "eur" ? Euro : DollarSign;

  return (
    <div className="page-grid stagger lg:grid-cols-2">
      <section className="card" aria-busy={status === "loading"}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="card-title !mb-0"><DollarSign size={20} aria-hidden="true" /> Tasa BCV</h2>
          <span className="flex items-center gap-2">
            <span role="status" className={`text-sm font-semibold ${statusColor}`}>{statusText}</span>
            <button type="button" className="btn btn-icon" aria-label="Actualizar tasas" disabled={status === "loading"} onClick={() => void refresh()}>
              <RefreshCw size={18} aria-hidden="true" className={status === "loading" ? "animate-spin" : ""} />
            </button>
          </span>
        </div>
        {split || status === "loading" ? (
          <>
            <p className="text-sm text-muted">Vigente · fecha valor: <strong className="block text-ink">{split ? formatDate(split.active.date) : "…"}</strong></p>
            <ul className="mt-3 grid gap-2">
              {(["usd", "eur"] as const).map((key) => (
                <li key={key} className="row flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-muted">{key === "usd" ? "Dólar" : "Euro"}</p>
                    <p className="text-3xl font-extrabold tabular-nums">{split ? formatMoney(split.active[key]) : "—"} <span className="text-base text-muted">Bs.</span></p>
                    <p className="min-h-6">{split?.before && <Change now={split.active[key]} before={split.before[key]} />}</p>
                  </div>
                  {split && <CopyButton text={split.active[key].toFixed(2).replace(".", ",")} label={key === "usd" ? "tasa del dólar" : "tasa del euro"} />}
                </li>
              ))}
            </ul>
            {/* Siempre tres líneas, para que la pantalla no salte al llegar los datos. */}
            <div className="mt-3 rounded-2xl border border-dashed border-line p-3">
              <p className="truncate text-sm font-semibold">
                {other2 ? `${split?.next ? "Próxima tasa" : "Tasa anterior"} · ${formatDate(other2.date, { day: "numeric", month: "long" })}` : "…"}
              </p>
              {(["usd", "eur"] as const).map((key) => (
                <p key={key} className="flex min-h-6 items-center gap-x-3 tabular-nums">
                  <span>{key === "usd" ? "$" : "€"} {other2 ? formatMoney(other2[key]) : "—"}</span>
                  {split?.next && <Change now={split.next[key]} before={split.active[key]} />}
                </p>
              ))}
            </div>
          </>
        ) : (
          <p className="text-muted">No hay conexión ni una tasa guardada. Toca actualizar cuando vuelva la red.</p>
        )}
      </section>

      <section className="card">
        <h2 className="card-title"><Repeat size={20} aria-hidden="true" /> Conversor</h2>
        <Segmented label="Moneda" className="mb-3">
          {([["usd", "Dólar", DollarSign], ["eur", "Euro", Euro], ["custom", "Personal", PenLine]] as const).map(([value, label, Icon]) => (
            <button key={value} type="button" aria-pressed={currency === value} onClick={() => setCurrency(value)}>
              <Icon size={16} aria-hidden="true" className="mr-1 inline" />{label}
            </button>
          ))}
        </Segmented>
        <Collapse open={useDay && currency !== "custom"}>
          {day && (
            <button type="button" className="btn mb-3 w-full text-accent" onClick={() => setUseDay(false)}>
              Usando la tasa del {formatDate(day.date, { day: "numeric", month: "short", year: "numeric" })} · volver a hoy
            </button>
          )}
        </Collapse>
        <Collapse open={currency === "custom"}>
          <label className="mb-3 block text-sm font-semibold">
            Tasa (Bs.)
            <input className="field mt-1" inputMode="decimal" value={custom} onChange={(e) => setCustom(e.target.value)} />
          </label>
        </Collapse>
        <div className="mb-3 flex items-end gap-2">
          <label className="block min-w-0 flex-1 text-sm font-semibold">
            <span className="flex items-center gap-1"><ForeignIcon size={15} aria-hidden="true" /> {currency === "eur" ? "Euros" : "Dólares"}</span>
            <input className="field mt-1 tabular-nums" inputMode="decimal" placeholder="0,00" value={foreign} onChange={(e) => setInput({ side: "foreign", text: e.target.value })} />
          </label>
          <CopyButton text={copyable(foreign)} label={currency === "eur" ? "euros" : "dólares"} />
        </div>
        <div className="mb-3 flex items-end gap-2">
          <label className="block min-w-0 flex-1 text-sm font-semibold">
            Bolívares
            <input className="field mt-1 tabular-nums" inputMode="decimal" placeholder="0,00" value={bolivars} onChange={(e) => setInput({ side: "bs", text: e.target.value })} />
          </label>
          <CopyButton text={copyable(bolivars)} label="bolívares" />
        </div>
        <div className="flex flex-wrap gap-2">
          {[1, 5, 10, 20, 50, 100].map((n) => (
            <button key={n} type="button" className="btn flex-1" onClick={() => setInput({ side: "foreign", text: String(n) })}>{n}</button>
          ))}
        </div>
      </section>

      <section className="card lg:col-span-2">
        <h2 className="card-title"><CalendarDays size={20} aria-hidden="true" /> Tasa de otra fecha</h2>
        <div className="lg:grid lg:grid-cols-2 lg:gap-5">
          <div className="min-w-0">
            <button type="button" className="btn btn-primary w-full" aria-expanded={calendarOpen} onClick={() => void openCalendar()}>
              <CalendarDays size={18} aria-hidden="true" /> {calendarOpen ? "Ocultar calendario" : "Abrir calendario"}
            </button>
            <Collapse open={calendarOpen && dates.length > 0}>
              {dates.length > 0 && <div className="pt-3"><RateCalendar dates={dates} selected={picked} onSelect={(d) => void pick(d)} /></div>}
            </Collapse>
          </div>
          <div aria-live="polite" className="min-w-0">
            {dayError && <p className="mt-3 text-up lg:mt-0">{dayError}</p>}
            {day ? (
              <div key={day.date} className="animate-pop mt-3 rounded-2xl bg-accent-soft p-3 lg:mt-0">
                <p className="font-semibold">{formatDate(day.date)}</p>
                <p className="tabular-nums">Dólar: <strong>{formatMoney(day.usd)} Bs.</strong></p>
                <p className="tabular-nums">Euro: <strong>{formatMoney(day.eur)} Bs.</strong></p>
                <button type="button" className="btn mt-2 w-full" onClick={() => setUseDay(true)}>Usar en el conversor</button>
              </div>
            ) : (
              !dayError && <p className="hidden min-h-11 items-center text-muted lg:flex">Elige un día del calendario para ver su tasa.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
