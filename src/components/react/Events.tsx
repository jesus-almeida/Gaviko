import { useState } from "react";
import { CalendarHeart, Heart, Plus, Trash2 } from "lucide-react";
import { nextOccurrence } from "../../lib/events";
import { START_DATE } from "../../lib/counter";
import { formatDate, todayInCaracas } from "../../lib/rates";
import { put, remove } from "../../lib/sync";
import { useSync } from "./useSync";

interface EventData {
  title: string;
  date: string;
  yearly: boolean;
}

export default function Events() {
  const { ready, items } = useSync();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [yearly, setYearly] = useState(true);

  const today = ready ? todayInCaracas() : "";
  const anniversary = { id: "", title: "Nuestro aniversario", date: todayInCaracas(START_DATE), yearly: true };
  const events = ready
    ? [anniversary, ...items("event").map((i) => ({ id: i.id, ...(i.data as unknown as EventData) }))]
        .map((e) => ({ ...e, next: nextOccurrence(e.date, e.yearly, today) }))
        .sort((a, b) => Number(a.next.days < 0) - Number(b.next.days < 0) || Math.abs(a.next.days) - Math.abs(b.next.days))
    : [];

  function add(event: { preventDefault(): void }) {
    event.preventDefault();
    if (!title.trim() || !date) return;
    put("event", crypto.randomUUID(), { title: title.trim(), date, yearly });
    setTitle("");
    setDate("");
  }

  return (
    <section className="card">
      <h2 className="card-title"><CalendarHeart size={20} aria-hidden="true" /> Fechas especiales</h2>
      <ul className="grid min-h-20 content-start gap-2">
        {events.map((e) => (
          <li key={e.id || "aniversario"} className="animate-pop flex items-center gap-3 rounded-2xl bg-accent-soft p-3">
            <span className="grid min-w-14 place-items-center text-center leading-tight">
              {e.next.days === 0 ? (
                <Heart aria-hidden="true" className="fill-current text-accent" />
              ) : (
                <>
                  <strong className="text-2xl text-accent tabular-nums">{Math.abs(e.next.days)}</strong>
                </>
              )}
              <span className="text-xs text-muted">
                {e.next.days === 0 ? "¡Hoy!" : e.next.days < 0 ? "días atrás" : e.next.days === 1 ? "día" : "días"}
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{e.title}</span>
              <span className="block text-sm text-muted">
                {formatDate(e.next.date, { day: "numeric", month: "long", year: "numeric" })}
                {e.next.years > 0 && ` · ${e.next.years} ${e.next.years === 1 ? "año" : "años"}`}
              </span>
            </span>
            {e.id && (
              <button type="button" className="btn btn-icon" aria-label={`Borrar ${e.title}`} onClick={() => remove(e.id)}>
                <Trash2 size={17} aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <details className="mt-3">
        <summary className="flex min-h-11 items-center gap-2 font-semibold text-accent"><Plus size={18} aria-hidden="true" /> Añadir fecha</summary>
        <form onSubmit={add} className="mt-2 grid gap-2">
          <input className="field" required maxLength={60} placeholder="¿Qué celebramos?" aria-label="Nombre de la fecha" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className="field" required type="date" aria-label="Fecha" value={date} onChange={(e) => setDate(e.target.value)} />
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" className="size-5 accent-accent" checked={yearly} onChange={(e) => setYearly(e.target.checked)} /> Se repite cada año
          </label>
          <button type="submit" className="btn btn-primary">Guardar fecha</button>
        </form>
      </details>
    </section>
  );
}
