import DecimalBase from "decimal.js";

// Precisión interna alta; en pantalla se muestran 12 dígitos significativos.
const Decimal = DecimalBase.clone({ precision: 40, maxE: 9000, minE: -9000 });
type D = InstanceType<typeof Decimal>;

const PI = new Decimal("3.1415926535897932384626433832795028841971");
const E = new Decimal("2.7182818284590452353602874713526624977572");
const EPSILON = new Decimal("1e-30");

export type AngleMode = "deg" | "rad";
export interface EvalOptions {
  angle?: AngleMode;
  ans?: string;
}
export type EvalResult = { ok: true; value: string } | { ok: false; error: string };

class CalcError extends Error {}

const FUNCTIONS = [
  "asin", "acos", "atan", "sinh", "cosh", "tanh",
  "sin", "cos", "tan", "ln", "log", "√", "∛", "abs",
] as const;
type Fn = (typeof FUNCTIONS)[number];

type Token =
  | { t: "num"; v: D }
  | { t: "fn"; v: Fn }
  | { t: "op"; v: string };

function tokenize(input: string, ans: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const rest = input.slice(i);
    if (rest[0] === " ") {
      i++;
      continue;
    }
    const num = /^(\d+(\.\d*)?|\.\d+)/.exec(rest);
    if (num) {
      tokens.push({ t: "num", v: new Decimal(num[0].replace(/\.$/, "")) });
      i += num[0].length;
      continue;
    }
    const fn = FUNCTIONS.find((f) => rest.startsWith(f));
    if (fn) {
      tokens.push({ t: "fn", v: fn });
      i += fn.length;
      continue;
    }
    if (rest.startsWith("Ans")) {
      tokens.push({ t: "num", v: new Decimal(ans) });
      i += 3;
    } else if (rest.startsWith("mod")) {
      tokens.push({ t: "op", v: "mod" });
      i += 3;
    } else if (rest[0] === "π") {
      tokens.push({ t: "num", v: PI });
      i++;
    } else if (rest[0] === "e") {
      tokens.push({ t: "num", v: E });
      i++;
    } else if ("+−×÷^()!%²".includes(rest[0]!)) {
      tokens.push({ t: "op", v: rest[0]! });
      i++;
    } else {
      throw new CalcError("Expresión no válida");
    }
  }
  return tokens;
}

function factorial(n: D): D {
  if (!n.isInteger() || n.isNegative() || n.gt(170)) {
    throw new CalcError("Factorial solo de enteros entre 0 y 170");
  }
  let result = new Decimal(1);
  for (let i = 2; i <= n.toNumber(); i++) result = result.times(i);
  return result;
}

const snap = (x: D): D => (x.abs().lt(EPSILON) ? new Decimal(0) : x);

function applyFunction(fn: Fn, x: D, angle: AngleMode): D {
  const toRad = (v: D) => (angle === "deg" ? v.times(PI).div(180) : v);
  const fromRad = (v: D) => (angle === "deg" ? v.times(180).div(PI) : v);
  const domain = (valid: boolean) => {
    if (!valid) throw new CalcError("Fuera del dominio");
  };
  if ((fn === "sin" || fn === "cos" || fn === "tan") && x.abs().gt("1e15")) {
    throw new CalcError("Ángulo demasiado grande");
  }
  switch (fn) {
    case "sin":
      return snap(Decimal.sin(toRad(angle === "deg" ? x.mod(360) : x)));
    case "cos":
      return snap(Decimal.cos(toRad(angle === "deg" ? x.mod(360) : x)));
    case "tan": {
      const rad = toRad(angle === "deg" ? x.mod(360) : x);
      if (Decimal.cos(rad).abs().lt(EPSILON)) throw new CalcError("Indefinido");
      return snap(Decimal.tan(rad));
    }
    case "asin":
      domain(x.abs().lte(1));
      return fromRad(Decimal.asin(x));
    case "acos":
      domain(x.abs().lte(1));
      return fromRad(Decimal.acos(x));
    case "atan":
      return fromRad(Decimal.atan(x));
    case "sinh":
      return Decimal.sinh(x);
    case "cosh":
      return Decimal.cosh(x);
    case "tanh":
      return Decimal.tanh(x);
    case "ln":
      domain(x.gt(0));
      return Decimal.ln(x);
    case "log":
      domain(x.gt(0));
      return Decimal.log10(x);
    case "√":
      domain(x.gte(0));
      return Decimal.sqrt(x);
    case "∛":
      return Decimal.cbrt(x);
    case "abs":
      return x.abs();
  }
}

interface Operand {
  value: D;
  /** Verdadero si es un porcentaje suelto, p. ej. el "10%" de "50 + 10%". */
  percent: boolean;
}

function parse(tokens: Token[], angle: AngleMode): D {
  let pos = 0;
  let depth = 0;

  const peekOp = () => {
    const tk = tokens[pos];
    return tk?.t === "op" ? tk.v : undefined;
  };

  function expression(): D {
    let left = term().value;
    for (let op = peekOp(); op === "+" || op === "−"; op = peekOp()) {
      pos++;
      const right = term();
      const amount = right.percent ? left.times(right.value) : right.value;
      left = op === "+" ? left.plus(amount) : left.minus(amount);
    }
    return left;
  }

  function term(): Operand {
    let left = unary();
    for (;;) {
      const op = peekOp();
      const next = tokens[pos];
      const implicit = !!next && (next.t !== "op" || next.v === "(");
      if (op === "×" || op === "÷" || op === "mod") pos++;
      else if (!implicit) return left;
      const right = unary().value;
      if ((op === "÷" || op === "mod") && right.isZero()) {
        throw new CalcError("No se puede dividir entre cero");
      }
      const value =
        op === "÷" ? left.value.div(right)
        : op === "mod" ? left.value.mod(right)
        : left.value.times(right);
      left = { value, percent: false };
    }
  }

  function unary(): Operand {
    const op = peekOp();
    if (op === "−" || op === "+") {
      pos++;
      const inner = unary();
      return op === "−" ? { ...inner, value: inner.value.neg() } : inner;
    }
    return power();
  }

  function power(): Operand {
    const base = postfix();
    if (peekOp() !== "^") return base;
    pos++;
    const exponent = unary().value; // asociativa por la derecha
    const value = base.value.pow(exponent);
    if (value.isNaN()) throw new CalcError("Fuera del dominio");
    return { value, percent: false };
  }

  function postfix(): Operand {
    let value = primary();
    let percent = false;
    for (let op = peekOp(); op === "!" || op === "%" || op === "²"; op = peekOp()) {
      pos++;
      percent = op === "%";
      if (op === "!") value = factorial(value);
      else if (op === "²") value = value.times(value);
      else value = value.div(100);
    }
    return { value, percent };
  }

  function group(): D {
    if (++depth > 100) throw new CalcError("Demasiados paréntesis");
    const value = expression();
    // Los paréntesis sin cerrar se cierran solos al final.
    if (peekOp() === ")") pos++;
    else if (pos < tokens.length) throw new CalcError("Expresión no válida");
    depth--;
    return value;
  }

  function primary(): D {
    const tk = tokens[pos++];
    if (!tk) throw new CalcError("Expresión incompleta");
    if (tk.t === "num") return tk.v;
    if (tk.t === "fn") {
      if (peekOp() === "(") {
        pos++;
        return applyFunction(tk.v, group(), angle);
      }
      return applyFunction(tk.v, unary().value, angle);
    }
    if (tk.v === "(") return group();
    throw new CalcError("Expresión no válida");
  }

  const result = expression();
  if (pos < tokens.length) throw new CalcError("Expresión no válida");
  return result;
}

export function formatNumber(value: D): string {
  const rounded = value.toSignificantDigits(12);
  if (rounded.isZero()) return "0";
  const abs = rounded.abs();
  if (abs.gte("1e15") || abs.lt("1e-9")) return rounded.toExponential();
  return rounded.toFixed();
}

export function evaluate(input: string, options: EvalOptions = {}): EvalResult {
  const { angle = "deg", ans = "0" } = options;
  try {
    const tokens = tokenize(input, ans);
    if (tokens.length === 0) return { ok: false, error: "Expresión incompleta" };
    const result = parse(tokens, angle);
    if (!result.isFinite()) return { ok: false, error: "Número demasiado grande" };
    return { ok: true, value: formatNumber(result) };
  } catch (error) {
    const message = error instanceof CalcError ? error.message : "Error de cálculo";
    return { ok: false, error: message };
  }
}

const BINARY = new Set(["+", "−", "×", "÷", "^", "mod"]);

/** Añade una tecla a la lista de símbolos aplicando las reglas de escritura. */
export function pushKey(keys: readonly string[], key: string): string[] {
  const last = keys.at(-1);
  if (key === ".") {
    let i = keys.length - 1;
    while (i >= 0 && /^\d$/.test(keys[i]!)) i--;
    if (keys[i] === ".") return [...keys];
    return last && /^\d$/.test(last) ? [...keys, "."] : [...keys, "0", "."];
  }
  if (/^\d$/.test(key) && last === "0") {
    const before = keys.at(-2);
    if (!before || !/^[\d.]$/.test(before)) return [...keys.slice(0, -1), key];
  }
  if (BINARY.has(key)) {
    if (!last) return key === "−" ? [key] : ["Ans", key];
    if (last === "(" || last.endsWith("(")) return key === "−" ? [...keys, key] : [...keys];
    if (BINARY.has(last)) {
      // "5 × −3" es válido; en otro caso el operador nuevo reemplaza al anterior.
      if (key === "−" && (last === "×" || last === "÷" || last === "^")) return [...keys, key];
      let end = keys.length;
      while (end > 0 && BINARY.has(keys[end - 1]!)) end--;
      const head = keys.slice(0, end);
      return head.length === 0 || head.at(-1)!.endsWith("(") ? [...head] : [...head, key];
    }
  }
  return [...keys, key];
}

/** Pega un número ("-1234.56") en lugar del que se está escribiendo, o detrás del operador. */
export function pasteNumber(keys: readonly string[], number: string): string[] {
  let end = keys.length;
  while (end > 0 && /^[\d.]$/.test(keys[end - 1]!)) end--;
  let head = keys.slice(0, end);
  // Un signo suelto delante del número que se reemplaza se va con él.
  if (end < keys.length && head.length === 1 && head[0] === "−") head = [];
  const last = head.at(-1);
  // Detrás de un valor completo, como "Ans" o ")", hace falta un operador.
  if (last && !BINARY.has(last) && !last.endsWith("(") && last !== "√" && last !== "∛") head = [...head, "×"];
  const digits = [...number.replace("-", "")];
  if (!number.startsWith("-")) return [...head, ...digits];
  return head.length ? [...head, "(", "−", ...digits, ")"] : ["−", ...digits];
}

/** Un resultado como se escribe aquí y sin notación científica, listo para copiar. */
export const toPlain = (value: string): string => new Decimal(value).toFixed().replace(".", ",");
