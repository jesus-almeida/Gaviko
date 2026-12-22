import { useCallback, useEffect, useRef, useState } from "react";
import { Calculator as CalculatorIcon, ClipboardPaste, Delete, FunctionSquare, History, Trash2, X } from "lucide-react";
import { evaluate, pasteNumber, pushKey, toPlain, type AngleMode } from "../../lib/calc";
import { parsePasted, readClipboard, watchCopied } from "../../lib/clipboard";
import { still } from "../../lib/motion";
import { isObject, read, write } from "../../lib/storage";
import Collapse from "./Collapse";
import CopyButton from "./CopyButton";
import MotionList from "./MotionList";

interface Entry {
  id: string;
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
  const [loaded, setLoaded] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const display = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Las operaciones guardadas antes no tenían id.
    setHistory(read<Entry[]>(HISTORY_KEY, [], isHistory).map((entry) => ({ ...entry, id: entry.id ?? crypto.randomUUID() })));
    setLoaded(true);
  }, []);
  useEffect(() => watchCopied(setCopied), []);

  const saveHistory = (next: Entry[]) => {
    setHistory(next);
    write(HISTORY_KEY, next);
  };

  const expression = keys.join("");
  const live = keys.length ? evaluate(expression, { angle, ans }) : null;

  const fail = useCallback((message: string) => {
    setError(message);
    if (still()) return;
    display.current?.animate(
      ["0", "-6px", "5px", "-3px", "2px", "0"].map((x) => ({ transform: `translateX(${x})` })),
      { duration: 280, easing: "ease-out" },
    );
  }, []);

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
          fail(result.error);
          return;
        }
        // En el historial se guarda el valor de Ans, no la palabra.
        const written = keys.join("").replaceAll("Ans", `(${ans})`);
        saveHistory([{ id: crypto.randomUUID(), expression: `${written} =`, result: result.value }, ...history].slice(0, 50));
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
    [keys, done, angle, ans, history, fail],
  );

  const insert = useCallback(
    (text: string) => {
      const number = parsePasted(text);
      if (number === null) return fail("Lo copiado no es un número");
      setError("");
      setKeys((prev) => pasteNumber(done ? [] : prev, number));
      setDone(false);
    },
    [done, fail],
  );
  const paste = () => readClipboard().then(insert, () => fail("Permite pegar para usar lo copiado"));

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => insert(event.clipboardData?.getData("text") ?? "");
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [insert]);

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

        <div ref={display} className="mb-3 rounded-2xl bg-accent-soft p-3">
          <output aria-live="polite" className="block px-1 text-right tabular-nums">
            <span className="block min-h-6 truncate text-sm text-muted" dir="rtl"><bdi>{preview}</bdi></span>
            {/* Solo el resultado entra con un salto; escribir cifras no lleva animación. */}
            <span key={String(done)} className={`block origin-right break-all font-bold leading-tight ${done ? "animate-pop" : ""} ${error ? "text-up text-xl" : shown.length > 14 ? "text-2xl" : "text-4xl"}`}>{shown}</span>
          </output>
          <div className="mt-2 flex justify-between gap-2">
            <button type="button" className={`btn !min-h-10 min-w-0 !px-4 !text-sm ${copied ? "!border-accent text-accent" : ""}`} onClick={() => void paste()}>
              <ClipboardPaste size={18} className="flex-none" aria-hidden="true" />
              <span className="truncate tabular-nums">Pegar{copied && ` ${copied.replace(".", ",")}`}</span>
            </button>
            <CopyButton className="!min-h-10 flex-none !px-4 !text-sm" text={live?.ok ? toPlain(live.value) : null} label="el resultado">Copiar</CopyButton>
          </div>
        </div>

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
                className={`btn !min-h-14 !rounded-2xl !text-xl ${key === "0" ? "col-span-2" : ""} ${key === "=" ? "btn-primary" : ""} ${"÷×−+%".includes(key) ? "btn-soft" : ""} ${key === "C" || key === "⌫" ? "text-up" : ""}`}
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
        <MotionList className="grid max-h-96 gap-2 overflow-x-hidden overflow-y-auto">
          {history.map((entry) => (
            <li key={entry.id} className="row flex items-center gap-2 p-2 pl-3">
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
              <button type="button" className="btn btn-icon" aria-label="Eliminar del historial" onClick={() => saveHistory(history.filter((e) => e.id !== entry.id))}>
                <X size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </MotionList>
        <Collapse open={history.length > 0}>
          <button type="button" className="btn mt-3 w-full" onClick={() => saveHistory([])}>
            <Trash2 size={18} aria-hidden="true" /> Limpiar historial
          </button>
        </Collapse>
        <Collapse open={loaded && !history.length}><p className="text-muted">Sin operaciones</p></Collapse>
      </section>
    </div>
  );
}
