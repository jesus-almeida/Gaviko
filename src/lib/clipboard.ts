/**
 * El número que hay en un texto copiado, con punto decimal ("Bs. 1.234,56" → "1234.56").
 * Devuelve null si no hay ninguno o si hay varios (una fecha, un teléfono con guion).
 */
export function parsePasted(text: string): string | null {
  const clean = text.slice(0, 200).replace(/bs\.?s?\.?/gi, " ").trim();
  const found = clean.match(/[\d.,]*\d/g);
  if (found?.length !== 1) return null;
  const at = clean.indexOf(found[0]);
  const before = clean.slice(0, at);
  const negative = /(^|[\s($€])[-−]\s*$/.test(before);
  // En "Ref.5" el punto es de la palabra, no del número.
  const token = /\p{L}$/u.test(before) ? found[0].replace(/^[.,]+/, "") : found[0];
  const digits = toDecimal(token);
  return digits && (negative ? `-${digits}` : digits);
}

function toDecimal(token: string): string | null {
  let whole = token;
  let decimals = "";
  const last = Math.max(token.lastIndexOf("."), token.lastIndexOf(","));
  if (last >= 0) {
    const mark = token[last]!;
    const both = token.includes(".") && token.includes(",");
    // Un solo punto con tres cifras detrás separa miles, como se escribe en Venezuela.
    const thousands = !both && (token.split(mark).length > 2 || (mark === "." && /^[1-9]\d{0,2}\.\d{3}$/.test(token)));
    if (!thousands) {
      whole = token.slice(0, last);
      decimals = token.slice(last + 1);
    }
  }
  if (/[.,]/.test(whole)) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(whole) && !/^\d{1,3}(,\d{3})+$/.test(whole)) return null;
    whole = whole.replace(/[.,]/g, "");
  }
  whole = whole.replace(/^0+(?=\d)/, "") || "0";
  return decimals ? `${whole}.${decimals}` : whole;
}

// Lo último copiado dentro de Gaviko. Sirve para mostrar «Pegar 939,50» donde el navegador
// no deja mirar el portapapeles (iPhone). Al pegar se lee siempre el portapapeles real.
const KEY = "copied";
const LIFE = 60_000;
const bus = new EventTarget();
const announce = () => bus.dispatchEvent(new Event("change"));

function remembered(): string | null {
  try {
    const { text, at } = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as { text?: string; at?: number };
    return text && at && Date.now() - at < LIFE ? text : null;
  } catch {
    return null;
  }
}

function forget() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
  announce();
}

export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ text, at: Date.now() }));
  } catch {}
  announce();
}

export const readClipboard = async (): Promise<string> => navigator.clipboard.readText();

/** El número copiado, si se puede saber sin pedir permiso ni molestar. */
async function peek(): Promise<string | null> {
  try {
    const { state } = await navigator.permissions.query({ name: "clipboard-read" as PermissionName });
    if (state === "granted") return parsePasted(await navigator.clipboard.readText());
  } catch {
    // Safari no tiene este permiso, o la página no está enfocada.
  }
  return parsePasted(remembered() ?? "");
}

/** Avisa del número copiado ahora y cada vez que pueda haber cambiado. */
export function watchCopied(onChange: (number: string | null) => void): () => void {
  let live = true;
  let timer = 0;
  const check = async () => {
    const number = await peek();
    if (!live) return;
    onChange(number);
    clearTimeout(timer);
    if (number) timer = window.setTimeout(check, LIFE);
  };
  bus.addEventListener("change", check);
  void check();
  return () => {
    live = false;
    clearTimeout(timer);
    bus.removeEventListener("change", check);
  };
}

if (typeof document !== "undefined") {
  // Al salir de la app o copiar a mano, lo recordado puede ya no ser lo copiado.
  let away = false;
  document.addEventListener("copy", forget);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") forget();
  });
  window.addEventListener("blur", () => (away = true));
  window.addEventListener("focus", () => {
    if (away) forget();
    away = false;
  });
}
