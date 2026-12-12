import { useCallback, useEffect, useState } from "react";
import { Calculator as CalculatorIcon, Delete, FunctionSquare, History, Trash2, X } from "lucide-react";
import { evaluate, pushKey, type AngleMode } from "../../lib/calc";
import { isObject, read, write } from "../../lib/storage";

interface Entry {
  expression: string;
  result: string | number;
}
const HISTORY_KEY = "calc_history";
const isHistory = (v: unknown) =>
  Array.isArray(v) && v.every((e) => isObject(e) && typeof e.expression === "string");

const BASIC = ["C", "⌫", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "="];
const CONTINUES = new Set(["+", "−", "×", "÷", "^", "mod", "%", "!", "²"]);

interface SciKey {
  label: string;
  keys: string[];
  name?: string;
}
const k = (label: string, keys: string[] = [label], name?: string): SciKey => ({ label, keys, name });

function scientificKeys(inverse: boolean): SciKey[] {
  const trig = inverse
    ? [k("sin⁻¹", ["asin("]), k("cos⁻¹", ["acos("]), k("tan⁻¹", ["atan("])]
    : [k("sin", ["sin("]), k("cos", ["cos("]), k("tan", ["tan("])];
  return [
    k("("), k(")"), k("mod"), k("Ans"), k("π"),
    ...trig, k("n!", ["!"], "factorial"), k("e"),
    k("sinh", ["sinh("]), k("cosh", ["cosh("]), k("tanh", ["tanh("]), k("ln", ["ln("]), k("log", ["log("]),
    k("x²", ["²"], "al cuadrado"), k("xʸ", ["^"], "potencia"), k("√", ["√("], "raíz cuadrada"), k("∛", ["∛("], "raíz cúbica"), k("|x|", ["abs("], "valor absoluto"),
    k("eˣ", ["e", "^", "("]), k("10ˣ", ["1", "0", "^", "("]), k("1/x", ["^", "(", "−", "1", ")"], "inverso"),
  ];
}

const KEYBOARD: Record<string, string> = {
  "*": "×", x: "×", "/": "÷", "-": "−", "+": "+", "^": "^", "%": "%", "(": "(", ")": ")", "!": "!", ".": ".", ",": ".",
};

export default function Calculator() {
  const [keys, setKeys] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const [ans, setAns] = useState("0");
  const [error, setError] = useState("");
  const [angle, setAngle] = useState<AngleMode>("deg");
  const [inverse, setInverse] = useState(false);
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<Entry[]>([]);

  useEffect(() => setHistory(read<Entry[]>(HISTORY_KEY, [], isHistory)), []);

  const saveHistory = (next: Entry[]) => {
    setHistory(next);
    write(HISTORY_KEY, next);
  };

  const expression = keys.join("");
  const live = keys.length ? evaluate(expression, { angle, ans }) : null;

  const press = useCallback(
    (added: string[]) => {
      setError("");
      const [first] = added;
      if (first === "C") {
        setKeys([]);
        setDone(false);
        return;
      }
      if (first === "⌫") {
        setKeys((prev) => (done ? prev : prev.slice(0, -1)));
        setDone(false);
        return;
      }
      if (first === "=") {
        if (!keys.length || done) return;
        const result = evaluate(keys.join(""), { angle, ans });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        // En el historial se guarda el valor de Ans, no la palabra.
        const written = keys.join("").replaceAll("Ans", `(${ans})`);
        saveHistory([{ expression: `${written} =`, result: result.value }, ...history].slice(0, 50));
        setAns(result.value);
        setDone(true);
        return;
      }
      setKeys((prev) => {
        let next = done ? (CONTINUES.has(first!) ? ["Ans"] : []) : prev;
        // "10ˣ" tras un número necesita una multiplicación para no pegar las cifras.
        if (added.length > 1 && first === "1" && /^[\d.]$/.test(next.at(-1) ?? "")) next = pushKey(next, "×");
        return added.reduce(pushKey, next);
      });
      setDone(false);
    },
    [keys, done, angle, ans, history],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const onButton = event.target instanceof HTMLButtonElement;
      let key: string | undefined;
      if (/^\d$/.test(event.key)) key = event.key;
      else if (event.key in KEYBOARD) key = KEYBOARD[event.key];
      else if (event.key === "=" || (event.key === "Enter" && !onButton)) key = "=";
      else if (event.key === "Backspace") key = "⌫";
      else if (event.key === "Escape") key = "C";
      if (!key) return;
      event.preventDefault();
      press([key]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  const shown = error || (done && live?.ok ? live.value : expression || "0");
  const preview = done ? `${expression} =` : live?.ok && live.value !== expression ? `= ${live.value}` : "\u00a0";

  return (
    <div className="page-grid stagger lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className="card">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="card-title !mb-0"><CalculatorIcon size={20} aria-hidden="true" /> Teclado</h2>
          <div className="flex gap-2">
            <button type="button" className="btn !min-h-10" onClick={() => setAngle(angle === "deg" ? "rad" : "deg")} aria-label={`Ángulos en ${angle === "deg" ? "grados" : "radianes"}`}>
              {angle.toUpperCase()}
            </button>
            <button type="button" className={`btn !min-h-10 lg:!hidden ${open ? "btn-primary" : ""}`} aria-expanded={open} aria-controls="sci-panel" onClick={() => setOpen(!open)}>
              <FunctionSquare size={18} aria-hidden="true" /> fx
            </button>
          </div>
        </div>

        <output aria-live="polite" className="mb-3 block rounded-2xl bg-accent-soft px-4 py-3 text-right tabular-nums">
          <span className="block min-h-6 truncate text-sm text-muted" dir="rtl"><bdi>{preview}</bdi></span>
          <span className={`block break-all font-bold leading-tight ${error ? "text-up text-xl" : shown.length > 14 ? "text-2xl" : "text-4xl"}`}>{shown}</span>
        </output>

        <div className="lg:grid lg:grid-cols-[5fr_4fr] lg:items-start lg:gap-3">
          <div id="sci-panel" className={`grid transition-[grid-template-rows,visibility,opacity] duration-300 ease-[var(--ease-out)] lg:visible lg:grid-rows-[1fr] lg:opacity-100 ${open ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr] opacity-0"}`}>
            <div className="min-h-0 overflow-hidden">
              <div className="grid grid-cols-5 gap-1.5 pb-3 lg:pb-0">
                <button type="button" className="btn col-span-5 !min-h-11 !px-0" aria-pressed={inverse} onClick={() => setInverse(!inverse)}>
                  {inverse ? "Funciones directas" : "Funciones inversas"}
                </button>
                {scientificKeys(inverse).map((key) => (
                  <button key={key.label} type="button" aria-label={key.name} className="btn !min-h-11 !rounded-xl !px-0 !text-sm" onClick={() => press(key.keys)}>
                    {key.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {BASIC.map((key) => (
              <button
                key={key}
                type="button"
                aria-label={key === "⌫" ? "Borrar" : key === "C" ? "Limpiar" : undefined}
                className={`btn !min-h-14 !rounded-2xl !text-xl ${key === "0" ? "col-span-2" : ""} ${key === "=" ? "btn-primary" : ""} ${"÷×−+%".includes(key) ? "!bg-accent-soft text-accent" : ""} ${key === "C" || key === "⌫" ? "text-up" : ""}`}
                onClick={() => press([key])}
              >
                {key === "⌫" ? <Delete size={22} aria-hidden="true" /> : key}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="card-title"><History size={20} aria-hidden="true" /> Historial</h2>
        {history.length === 0 ? (
          <p className="text-muted">Sin operaciones</p>
        ) : (
          <>
            <ul className="max-h-96 space-y-2 overflow-y-auto">
              {history.map((entry, i) => (
                <li key={`${history.length - i}-${entry.expression}`} className="animate-pop flex items-center gap-2 rounded-2xl bg-accent-soft p-2 pl-3">
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-right tabular-nums"
                    aria-label={`Usar resultado ${entry.result}`}
                    onClick={() => {
                      setAns(String(entry.result));
                      setKeys((prev) => (done ? ["Ans"] : pushKey(prev, "Ans")));
                      setDone(false);
                      setError("");
                    }}
                  >
                    <span className="block truncate text-sm text-muted">{entry.expression}</span>
                    <span className="block truncate font-bold">{entry.result}</span>
                  </button>
                  <button type="button" className="btn btn-icon" aria-label="Eliminar del historial" onClick={() => saveHistory(history.filter((_, j) => j !== i))}>
                    <X size={18} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn mt-3 w-full" onClick={() => saveHistory([])}>
              <Trash2 size={18} aria-hidden="true" /> Limpiar historial
            </button>
          </>
        )}
      </section>
    </div>
  );
}
