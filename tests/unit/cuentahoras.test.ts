import { describe, expect, it } from "vitest";
import {
  aDecimas,
  decimasAMinutos,
  formatearCuentahoras,
  parsearCuentahoras,
} from "../../src/domain/cuentahoras";
import { formatearDuracion } from "../../src/domain/tiempo";

describe("parsearCuentahoras", () => {
  it("acepta coma o punto", () => {
    expect(parsearCuentahoras("1234,5")).toBe(12345);
    expect(parsearCuentahoras("1234.5")).toBe(12345);
    expect(parsearCuentahoras("12")).toBe(120);
  });
  it("acepta ceros y espacios a los lados", () => {
    expect(parsearCuentahoras("1,0")).toBe(10);
    expect(parsearCuentahoras("0,0")).toBe(0);
    expect(parsearCuentahoras(" 1,5 ")).toBe(15);
  });
  it("rechaza más de 1 decimal, negativos y basura", () => {
    for (const x of ["1,25", "1,50", ".5", ",5", "-1,0", "a", "", "1,", "1,2,3"]) {
      expect(parsearCuentahoras(x)).toBeNull();
    }
  });
});

describe("aDecimas sin errores de coma flotante", () => {
  it("redondea con Math.round", () => {
    expect(aDecimas(1234.5)).toBe(12345);
    // 1.1 * 10 = 11.000000000000002 en coma flotante
    expect(aDecimas(1.1)).toBe(11);
    expect(aDecimas(0.3)).toBe(3);
    expect(aDecimas(1235.9) - aDecimas(1234.5)).toBe(14);
  });
});

describe("formato y equivalente h:mm", () => {
  it("formatea con coma", () => {
    expect(formatearCuentahoras(12345)).toBe("1234,5");
    expect(formatearCuentahoras(14)).toBe("1,4");
    expect(formatearCuentahoras(0)).toBe("0,0");
  });
  it("0,1 h = 6 min exactos", () => {
    expect(decimasAMinutos(1)).toBe(6);
    expect(formatearDuracion(decimasAMinutos(14))).toBe("1:24");
    expect(formatearDuracion(decimasAMinutos(4))).toBe("0:24");
  });
});
