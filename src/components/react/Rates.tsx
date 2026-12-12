import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarDays, Check, Copy, DollarSign, Euro, LineChart, PenLine, RefreshCw, Repeat } from "lucide-react";
import {
  fetchDates, fetchDay, fetchRecent, formatDate, formatMoney, parseAmount, splitLatest, todayInCaracas, variation,
  type DayRate,
} from "../../lib/rates";
import { useRates } from "./useRates";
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

function CopyButton({ value, label }: { value: number; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-icon"
      aria-label={copied ? "Copiado" : `Copiar ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value.toFixed(2).replace(".", ","));
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check size={18} className="animate-pop text-down" aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
    </button>
  );
}

function Sparkline({ rates, field }: { rates: DayRate[]; field: "usd" | "eur" }) {
  if (rates.length < 2) return <p className="flex h-[9.25rem] items-center justify-center text-muted">Sin datos para la gráfica todavía.</p>;
  const values = rates.map((r) => r[field]);
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 300},${90 - ((v - min) / range) * 80}`).join(" ");
  return (
    <figure>
      <svg viewBox="0 0 300 100" preserveAspectRatio="none" className="h-32 w-full text-accent" role="img" aria-label={`De ${formatMoney(values[0]!)} a ${formatMoney(values.at(-1)!)} bolívares`}>
        <polygon points={`0,100 ${points} 300,100`} fill="currentColor" opacity="0.12" />
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <figcaption className="mt-1 flex justify-between text-xs text-muted">
        <span>{formatDate(rates[0]!.date, { day: "numeric", month: "short" })} · {formatMoney(values[0]!)}</span>
        <span>{formatDate(rates.at(-1)!.date, { day: "numeric", month: "short" })} · {formatMoney(values.at(-1)!)}</span>
      </figcaption>
    </figure>
  );
}

export default function Rates() {
  const { latest, status, refresh } = useRates();
  const [currency, setCurrency] = useState<Currency>("usd");
  const [custom, setCustom] = useState("1");
  const [input, setInput] = useState<{ side: "foreign" | "bs"; text: string }>({ side: "foreign", text: "1" });
  const [range, setRange] = useState(7);
  const [recent, setRecent] = useState<DayRate[]>([]);
  const [dates, setDates] = useState<string[]>([]);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [day, setDay] = useState<DayRate | null>(null);
  const [dayError, setDayError] = useState("");
  const [useDay, setUseDay] = useState(false);

  const split = latest ? splitLatest(latest, todayInCaracas()) : null;
  const other2 = split?.next ?? split?.before ?? null;
  const newestDate = latest?.current.date;

  useEffect(() => {
    if (newestDate) void fetchRecent(range, newestDate).then(setRecent);
  }, [range, newestDate]);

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
            <p className="text-sm text-muted">Vigente · fecha valor: <strong className="text-ink">{split ? formatDate(split.active.date) : "…"}</strong></p>
            <ul className="mt-3 grid gap-2">
              {(["usd", "eur"] as const).map((key) => (
                <li key={key} className="flex items-center justify-between gap-2 rounded-2xl bg-accent-soft p-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-muted">{key === "usd" ? "Dólar" : "Euro"}</p>
                    <p className="text-3xl font-extrabold tabular-nums">{split ? formatMoney(split.active[key]) : "—"} <span className="text-base text-muted">Bs.</span></p>
                    <p className="min-h-6">{split?.before && <Change now={split.active[key]} before={split.before[key]} />}</p>
                  </div>
                  {split && <CopyButton value={split.active[key]} label={key === "usd" ? "tasa del dólar" : "tasa del euro"} />}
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
        <div className="segmented mb-3" role="group" aria-label="Moneda">
          {([["usd", "Dólar", DollarSign], ["eur", "Euro", Euro], ["custom", "Personal", PenLine]] as const).map(([value, label, Icon]) => (
            <button key={value} type="button" aria-pressed={currency === value} onClick={() => setCurrency(value)}>
              <Icon size={16} aria-hidden="true" className="mr-1 inline" />{label}
            </button>
          ))}
        </div>
        {useDay && day && currency !== "custom" && (
          <button type="button" className="btn animate-pop mb-3 w-full text-accent" onClick={() => setUseDay(false)}>
            Usando la tasa del {formatDate(day.date, { day: "numeric", month: "short", year: "numeric" })} · volver a hoy
          </button>
        )}
        {currency === "custom" && (
          <label className="animate-pop mb-3 block text-sm font-semibold">
            Tasa (Bs.)
            <input className="field mt-1" inputMode="decimal" value={custom} onChange={(e) => setCustom(e.target.value)} />
          </label>
        )}
        <label className="mb-3 block text-sm font-semibold">
          <span className="flex items-center gap-1"><ForeignIcon size={15} aria-hidden="true" /> {currency === "eur" ? "Euros" : "Dólares"}</span>
          <input className="field mt-1 tabular-nums" inputMode="decimal" placeholder="0,00" value={foreign} onChange={(e) => setInput({ side: "foreign", text: e.target.value })} />
        </label>
        <label className="mb-3 block text-sm font-semibold">
          Bolívares
          <input className="field mt-1 tabular-nums" inputMode="decimal" placeholder="0,00" value={bolivars} onChange={(e) => setInput({ side: "bs", text: e.target.value })} />
        </label>
        <div className="flex flex-wrap gap-2">
          {[1, 5, 10, 20, 50, 100].map((n) => (
            <button key={n} type="button" className="btn flex-1" onClick={() => setInput({ side: "foreign", text: String(n) })}>{n}</button>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="card-title !mb-0"><LineChart size={20} aria-hidden="true" /> Evolución {currency === "eur" ? "del euro" : "del dólar"}</h2>
          <div className="segmented" role="group" aria-label="Rango">
            {[7, 30].map((n) => (
              <button key={n} type="button" aria-pressed={range === n} onClick={() => setRange(n)}>{n} días</button>
            ))}
          </div>
        </div>
        <Sparkline rates={recent} field={currency === "eur" ? "eur" : "usd"} />
      </section>

      <section className="card">
        <h2 className="card-title"><CalendarDays size={20} aria-hidden="true" /> Tasa de otra fecha</h2>
        <button type="button" className="btn btn-primary mb-3 w-full" aria-expanded={calendarOpen} onClick={() => void openCalendar()}>
          <CalendarDays size={18} aria-hidden="true" /> {calendarOpen ? "Ocultar calendario" : "Abrir calendario"}
        </button>
        {calendarOpen && dates.length > 0 && <RateCalendar dates={dates} selected={picked} onSelect={(d) => void pick(d)} />}
        <div aria-live="polite">
          {dayError && <p className="mt-3 text-up">{dayError}</p>}
          {day && (
            <div key={day.date} className="animate-pop mt-3 rounded-2xl bg-accent-soft p-3">
              <p className="font-semibold">{formatDate(day.date)}</p>
              <p className="tabular-nums">Dólar: <strong>{formatMoney(day.usd)} Bs.</strong></p>
              <p className="tabular-nums">Euro: <strong>{formatMoney(day.eur)} Bs.</strong></p>
              <button type="button" className="btn mt-2 w-full" onClick={() => setUseDay(true)}>Usar en el conversor</button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
