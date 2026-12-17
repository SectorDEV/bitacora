import { describe, expect, it } from "vitest";
import { bloqueMin, consumoLh, cuentahorasDec, vueloMin } from "../../src/domain/calculos";
import { textoConsumo, textoCuentahoras, textoDuracion } from "../../src/domain/formato";
import { formatearDuracion } from "../../src/domain/tiempo";
import type { Mantenimiento, Vuelo } from "../../src/domain/tipos";

const comun = {
  id: "x",
  fecha: "2026-03-14",
  avion: "Cessna 172",
  matricula: "EC-ABC",
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
};

// Ejemplo 1 del SPEC
const vuelo: Vuelo = {
  ...comun,
  tipo: "vuelo",
  horaInicio: "10:00",
  horaDespegue: "10:12",
  horaAterrizaje: "11:27",
  horaFin: "11:35",
  cuentahorasInicio: 1234.5,
  cuentahorasFin: 1235.9,
  repostadoL: 40,
  consumidoL: 28,
};

// Ejemplo 2 del SPEC
const mant: Mantenimiento = {
  ...comun,
  tipo: "mantenimiento",
  fecha: "2026-03-20",
  horaInicio: "09:00",
  horaFin: "09:25",
  cuentahorasInicio: 1235.9,
  cuentahorasFin: 1236.3,
  consumidoL: 6,
};

/** Los cuatro textos que muestra el formulario, tal como los fija el SPEC. */
function textos(r: Vuelo | Mantenimiento) {
  return {
    bloque: textoDuracion(bloqueMin(r)),
    vuelo: textoDuracion(vueloMin(r)),
    cuentahoras: textoCuentahoras(cuentahorasDec(r)),
    consumo: textoConsumo(consumoLh(r)),
  };
}

describe("CA-01: ejemplo 1 (vuelo)", () => {
  it("textos mostrados", () => {
    expect(textos(vuelo)).toEqual({
      bloque: "1:35",
      vuelo: "1:15",
      cuentahoras: "1,4 h (1:24)",
      consumo: "17,7 L/h",
    });
  });
  it("bloque 1:35", () => {
    expect(bloqueMin(vuelo)).toBe(95);
    expect(formatearDuracion(bloqueMin(vuelo)!)).toBe("1:35");
  });
  it("vuelo 1:15", () => {
    expect(vueloMin(vuelo)).toBe(75);
    expect(formatearDuracion(vueloMin(vuelo)!)).toBe("1:15");
  });
  it("cuentahoras 1,4 h (1:24)", () => {
    expect(cuentahorasDec(vuelo)).toBe(14);
    expect(textos(vuelo).cuentahoras).toBe("1,4 h (1:24)");
  });
  it("consumo 17,7 L/h", () => {
    expect(consumoLh(vuelo)).toBe(17.7);
  });
});

describe("CA-02: ejemplo 2 (mantenimiento)", () => {
  it("textos mostrados", () => {
    expect(textos(mant)).toEqual({
      bloque: "0:25",
      vuelo: "—",
      cuentahoras: "0,4 h (0:24)",
      consumo: "14,4 L/h",
    });
  });
  it("bloque 0:25", () => {
    expect(formatearDuracion(bloqueMin(mant)!)).toBe("0:25");
  });
  it("sin tiempo de vuelo (—)", () => {
    expect(vueloMin(mant)).toBeNull();
  });
  it("cuentahoras 0,4 h (0:24)", () => {
    expect(textos(mant).cuentahoras).toBe("0,4 h (0:24)");
  });
  it("consumo 14,4 L/h", () => {
    expect(consumoLh(mant)).toBe(14.4);
  });
});

describe("CA-12: bloque 0", () => {
  it("el consumo se muestra como — y no hay error", () => {
    expect(textoConsumo(consumoLh({ ...mant, horaFin: "09:00" }))).toBe("—");
    const cero: Mantenimiento = { ...mant, horaInicio: "09:00", horaFin: "09:00" };
    expect(bloqueMin(cero)).toBe(0);
    expect(() => consumoLh(cero)).not.toThrow();
    expect(consumoLh(cero)).toBeNull();
  });
});

describe("redondeo sin errores de coma flotante", () => {
  it("usa décimas enteras, no multiplicaciones flotantes", () => {
    // 0.3 L en 6 min = 3,0 L/h exactos
    const r: Mantenimiento = { ...mant, horaInicio: "09:00", horaFin: "09:06", consumidoL: 0.3 };
    expect(consumoLh(r)).toBe(3);
    // 1,1 h: 1235.1 - 1234 da 1,1 exacto en décimas
    const c: Mantenimiento = { ...mant, cuentahorasInicio: 1234, cuentahorasFin: 1235.1 };
    expect(cuentahorasDec(c)).toBe(11);
  });
  it("redondea a 1 decimal con Math.round", () => {
    // 1,0 L en 0:07 = 8,571… -> 8,6
    const r: Mantenimiento = { ...mant, horaInicio: "09:00", horaFin: "09:07", consumidoL: 1 };
    expect(consumoLh(r)).toBe(8.6);
  });
});

describe("casos límite del consumo", () => {
  const con = (inicio: string, fin: string, litros: number): Mantenimiento => ({
    ...mant,
    horaInicio: inicio,
    horaFin: fin,
    consumidoL: litros,
  });
  it("0 litros con bloque > 0 da 0 (no null)", () => {
    expect(consumoLh(con("09:00", "09:25", 0))).toBe(0);
  });
  it("bloque de 1 minuto con muchos litros", () => {
    expect(consumoLh(con("09:00", "09:01", 10))).toBe(600);
  });
  it("decimales difíciles en coma flotante", () => {
    // 28,3 L en 95 min = 17,873… -> 17,9
    expect(consumoLh(con("10:00", "11:35", 28.3))).toBe(17.9);
  });
  it("empate de redondeo: 0,1 L en 0:40 = 0,15 sube a 0,2 (Math.round)", () => {
    expect(consumoLh(con("09:00", "09:40", 0.1))).toBe(0.2);
  });
  it("el bloque puede pasar de 1 hora", () => {
    expect(bloqueMin(con("08:00", "17:59", 1))).toBe(599);
  });
});

describe("horas no válidas o a medio escribir devuelven null", () => {
  it.each(["", "1", "25:00", "10:5"])("hora fin %j", (h) => {
    const r = { ...mant, horaFin: h };
    expect(bloqueMin(r)).toBeNull();
    expect(consumoLh(r)).toBeNull();
  });
  it("en un vuelo, el tiempo de vuelo también", () => {
    expect(vueloMin({ ...vuelo, horaAterrizaje: "" })).toBeNull();
    expect(vueloMin({ ...vuelo, horaDespegue: "1" })).toBeNull();
    expect(bloqueMin({ ...vuelo, horaInicio: "" })).toBeNull();
  });
  it("la hora inicial inválida también anula el bloque", () => {
    expect(bloqueMin({ ...mant, horaInicio: "abc" })).toBeNull();
  });
});
