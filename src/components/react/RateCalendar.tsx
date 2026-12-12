import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatDate } from "../../lib/rates";

interface Props {
  dates: string[];
  selected: string | null;
  onSelect: (date: string) => void;
}

const shift = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

const COL_START = ["col-start-1", "col-start-2", "col-start-3", "col-start-4", "col-start-5", "col-start-6", "col-start-7"];

export default function RateCalendar({ dates, selected, onSelect }: Props) {
  const available = useMemo(() => new Set(dates), [dates]);
  const newest = dates[0]!.slice(0, 7);
  const oldest = dates.at(-1)!.slice(0, 7);
  const [month, setMonth] = useState(selected?.slice(0, 7) ?? newest);

  useEffect(() => {
    if (selected) setMonth(selected.slice(0, 7));
  }, [selected]);

  const [y, m] = month.split("-").map(Number) as [number, number];
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // semana desde lunes
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();

  return (
    <div className="animate-pop">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className="btn btn-icon" aria-label="Mes anterior" disabled={month <= oldest} onClick={() => setMonth(shift(month, -1))}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <strong aria-live="polite">{formatDate(`${month}-01`, { month: "long", year: "numeric" })}</strong>
        <button type="button" className="btn btn-icon" aria-label="Mes siguiente" disabled={month >= newest} onClick={() => setMonth(shift(month, 1))}>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["L", "M", "X", "J", "V", "S", "D"].map((d) => (
          <span key={d} aria-hidden="true" className="text-xs font-semibold text-muted">{d}</span>
        ))}
        {Array.from({ length }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, "0")}`;
          const enabled = available.has(date);
          return (
            <button
              key={date}
              type="button"
              disabled={!enabled}
              aria-label={formatDate(date)}
              aria-pressed={date === selected}
              
              className={`aspect-square min-h-10 rounded-xl text-sm tabular-nums transition-transform active:scale-90 ${i === 0 ? COL_START[offset] : ""} ${
                date === selected ? "bg-accent font-bold text-on-accent" : enabled ? "bg-accent-soft font-semibold" : "text-muted opacity-40"
              }`}
              onClick={() => onSelect(date)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
