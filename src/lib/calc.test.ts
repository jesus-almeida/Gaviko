import { describe, expect, it } from "vitest";
import { evaluate, pasteNumber, pushKey, toPlain, type AngleMode } from "./calc";

const value = (expr: string, angle: AngleMode = "deg", ans = "0") => {
  const r = evaluate(expr, { angle, ans });
  return r.ok ? r.value : `ERR: ${r.error}`;
};

describe("aritmética y precedencia", () => {
  it.each([
    ["5+3×2", "11"],
    ["5×3+2", "17"],
    ["10−4−3", "3"],
    ["100÷5÷2", "10"],
    ["2+3×4^2", "50"],
    ["2^3^2", "512"],
    ["−2^2", "-4"],
    ["(−2)^2", "4"],
    ["2^−1", "0.5"],
    ["5×−3", "-15"],
    ["5−−3", "8"],
    ["(2+3)×4", "20"],
    ["((2+3)×(4−1))÷5", "3"],
    ["(2+3", "5"],
    ["2(3+1)", "8"],
    ["2π÷π", "2"],
    ["10mod3", "1"],
    ["0×5", "0"],
    ["7.", "7"],
    [".5+.5", "1"],
  ])("%s = %s", (expr, expected) => expect(value(expr)).toBe(expected));
});

describe("decimales exactos", () => {
  it.each([
    ["0.1+0.2", "0.3"],
    ["0.3−0.1", "0.2"],
    ["1.005×1000", "1005"],
    ["4.35×100", "435"],
    ["1÷3×3", "1"],
    ["1÷3", "0.333333333333"],
    ["140×2+150", "430"],
  ])("%s = %s", (expr, expected) => expect(value(expr)).toBe(expected));
});

describe("porcentaje contextual", () => {
  it.each([
    ["50+10%", "55"],
    ["50−10%", "45"],
    ["200×10%", "20"],
    ["200÷10%", "2000"],
    ["10%", "0.1"],
    ["50+10%×2", "50.2"],
    ["100+10%+10%", "121"],
  ])("%s = %s", (expr, expected) => expect(value(expr)).toBe(expected));
});

describe("funciones científicas", () => {
  it.each([
    ["sin(30)", "0.5"],
    ["sin(180)", "0"],
    ["sin(90)", "1"],
    ["cos(90)", "0"],
    ["cos(60)", "0.5"],
    ["cos(360)", "1"],
    ["tan(45)", "1"],
    ["asin(0.5)", "30"],
    ["acos(0)", "90"],
    ["atan(1)", "45"],
    ["sinh(0)", "0"],
    ["cosh(0)", "1"],
    ["tanh(0)", "0"],
    ["ln(e)", "1"],
    ["log(1000)", "3"],
    ["√(16)", "4"],
    ["√16+1", "5"],
    ["∛(27)", "3"],
    ["∛(−8)", "-2"],
    ["abs(−7)", "7"],
    ["5!", "120"],
    ["0!", "1"],
    ["3²", "9"],
    ["−3²", "-9"],
    ["2^0.5×2^0.5", "2"],
  ])("%s = %s", (expr, expected) => expect(value(expr)).toBe(expected));

  it("usa radianes cuando se pide", () => {
    expect(value("sin(π÷2)", "rad")).toBe("1");
    expect(value("cos(π)", "rad")).toBe("-1");
    expect(value("sin(π)", "rad")).toBe("0");
    expect(value("atan(1)×4", "rad")).toBe("3.14159265359");
  });

  it("recupera el resultado anterior con Ans", () => {
    expect(value("Ans+1", "deg", "41")).toBe("42");
    expect(value("Ans×2", "deg", "-3")).toBe("-6");
    expect(value("Ans÷2", "deg", "1e+20")).toBe("5e+19");
  });
});

describe("errores controlados", () => {
  it.each([
    "1÷0",
    "5mod0",
    "√(−1)",
    "ln(0)",
    "log(−5)",
    "tan(90)",
    "tan(270)",
    "asin(2)",
    "acos(−2)",
    "3.5!",
    "(−1)!",
    "171!",
    "(−8)^0.5",
    "10^10000",
    "5+",
    ")",
    "2)",
    "",
    "abc",
  ])("%s devuelve error sin lanzar", (expr) => {
    expect(evaluate(expr).ok).toBe(false);
  });

  it("no se desborda con muchos paréntesis", () => {
    expect(evaluate("(".repeat(500) + "1").ok).toBe(false);
  });

  it("usa notación exponencial para números enormes o diminutos", () => {
    expect(value("10^20")).toBe("1e+20");
    expect(value("10^−12")).toBe("1e-12");
  });
});

describe("escritura de teclas", () => {
  const type = (...keys: string[]) => keys.reduce<string[]>(pushKey, []).join("");

  it("evita dos puntos en un mismo número", () => {
    expect(type("1", ".", "5", ".", "2")).toBe("1.52");
    expect(type("1", ".", "5", "+", ".", "2")).toBe("1.5+0.2");
  });
  it("no deja ceros a la izquierda", () => {
    expect(type("0", "0", "7")).toBe("7");
    expect(type("1", "0", "0")).toBe("100");
    expect(type("0", ".", "0", "5")).toBe("0.05");
  });
  it("reemplaza operadores seguidos", () => {
    expect(type("5", "+", "×")).toBe("5×");
    expect(type("5", "×", "−")).toBe("5×−");
    expect(type("5", "×", "−", "+")).toBe("5+");
    expect(type("5", "+", "−")).toBe("5−");
  });
  it("continúa desde Ans si se empieza con un operador", () => {
    expect(type("+", "2")).toBe("Ans+2");
    expect(type("−", "2")).toBe("−2");
  });
  it("solo permite el signo negativo tras abrir paréntesis", () => {
    expect(type("(", "×")).toBe("(");
    expect(type("(", "−", "2")).toBe("(−2");
    expect(type("sin(", "+")).toBe("sin(");
  });
});

describe("pegar un número", () => {
  const paste = (keys: string[], number: string) => pasteNumber(keys, number).join("");

  it.each([
    [[], "939.5", "939.5"],
    [["1", "2", ".", "5"], "939.5", "939.5"],
    [["5", "+"], "20", "5+20"],
    [["5", "+", "1", "0"], "20", "5+20"],
    [["sin("], "30", "sin(30"],
    [["Ans"], "3", "Ans×3"],
    [["(", "2", ")"], "3", "(2)×3"],
    [[], "-5", "−5"],
    [["−", "5"], "-7", "−7"],
    [["−"], "5", "−5"],
    [["8", "−"], "-5", "8−(−5)"],
  ])("%j ← %s", (keys, number, expected) => expect(paste(keys, number)).toBe(expected));

  it("un negativo pegado se calcula bien", () => {
    expect(value(paste(["8", "−"], "-5"))).toBe("13");
    expect(value(paste(["2", "×"], "-5"))).toBe("-10");
  });

  it("copia sin notación científica y con coma", () => {
    expect(toPlain("1234.5")).toBe("1234,5");
    expect(toPlain("-3")).toBe("-3");
    expect(toPlain("1e+20")).toBe("100000000000000000000");
    expect(toPlain("1e-12")).toBe("0,000000000001");
  });
});
