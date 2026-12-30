import { describe, expect, it } from "vitest";
import {
  aplicarFiltro,
  enPeriodo,
  filtroVigente,
  matriculas,
  totales,
  type Periodo,
} from "../../src/domain/totales";
import { textoConsumo, textoCuentahoras, textoDuracion, textoLitros, textoTotales } from "../../src/domain/formato";
import type { Mantenimiento, Registro, Vuelo } from "../../src/domain/tipos";

const comun = {
  avion: "Cessna 172",
  matricula: "EC-ABC",
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
};
// Ejemplo 1 (vuelo) y ejemplo 2 (mantenimiento) del SPEC
const ej1: Vuelo = {
  ...comun,
  id: "1",
  tipo: "vuelo",
  fecha: "2026-03-14",
  horaInicio: "10:00",
  horaDespegue: "10:12",
  horaAterrizaje: "11:27",
  horaFin: "11:35",
  cuentahorasInicio: 1234.5,
  cuentahorasFin: 1235.9,
  repostadoL: 40,
  consumidoL: 28,
};
const ej2: Mantenimiento = {
  ...comun,
  id: "2",
  tipo: "mantenimiento",
  fecha: "2026-03-20",
  horaInicio: "09:00",
  horaFin: "09:25",
  cuentahorasInicio: 1235.9,
  cuentahorasFin: 1236.3,
  consumidoL: 6,
};
const marzo: Periodo = { tipo: "mes", anio: 2026, mes: 3 };
const total: Periodo = { tipo: "total" };

/** Construye un mantenimiento sencillo con el bloque y los litros dados. */
function mant(id: string, fin: string, litros: number, extra: Partial<Mantenimiento> = {}): Mantenimiento {
  return { ...ej2, id, horaInicio: "09:00", horaFin: fin, consumidoL: litros, ...extra };
}

describe("CA-03: ejemplo 3, totales de marzo de 2026", () => {
  const t = totales([ej1, ej2], marzo);
  it("recuentos", () => {
    expect([t.vuelos, t.mantenimientos]).toEqual([1, 1]);
  });
  it("bloque 2:00 y vuelo 1:15", () => {
    expect(textoDuracion(t.bloqueMin)).toBe("2:00");
    expect(textoDuracion(t.vueloMin)).toBe("1:15");
  });
  it("cuentahoras 1,8 h (1:48)", () => {
    expect(textoCuentahoras(t.cuentahorasDec)).toBe("1,8 h (1:48)");
  });
  it("litros repostados 40,0 y consumidos 34,0", () => {
    expect(textoLitros(t.repostadoDec)).toBe("40,0");
    expect(textoLitros(t.consumidoDec)).toBe("34,0");
  });
  it("consumo medio 17,0 L/h", () => {
    expect(textoConsumo(t.consumoMedioLh)).toBe("17,0 L/h");
  });
});

describe("CA-03: textos de la pantalla Totales (ejemplo 3)", () => {
  it("mes de marzo de 2026", () => {
    expect(textoTotales(totales([ej1, ej2], marzo))).toEqual({
      vuelos: "1",
      mantenimientos: "1",
      vuelo: "1:15",
      aterrizajes: "0",
      bloque: "2:00",
      cuentahoras: "1,8 h (1:48)",
      repostado: "40,0 L",
      consumido: "34,0 L",
      consumoMedio: "17,0 L/h",
    });
  });
  it("año y total dan lo mismo si solo hay registros de marzo de 2026", () => {
    const delMes = textoTotales(totales([ej1, ej2], marzo));
    expect(textoTotales(totales([ej1, ej2], { tipo: "anio", anio: 2026 }))).toEqual(delMes);
    expect(textoTotales(totales([ej1, ej2], total))).toEqual(delMes);
  });
  it("periodo vacío: ceros y consumo medio —", () => {
    expect(textoTotales(totales([], marzo))).toEqual({
      vuelos: "0",
      mantenimientos: "0",
      vuelo: "0:00",
      aterrizajes: "0",
      bloque: "0:00",
      cuentahoras: "0,0 h (0:00)",
      repostado: "0,0 L",
      consumido: "0,0 L",
      consumoMedio: "—",
    });
  });
});

describe("CA-12: periodo sin registros", () => {
  it("totales a 0 y consumo medio —", () => {
    const t = totales([ej1, ej2], { tipo: "mes", anio: 2026, mes: 4 });
    expect(t).toEqual({
      vuelos: 0,
      mantenimientos: 0,
      bloqueMin: 0,
      vueloMin: 0,
      aterrizajes: 0,
      cuentahorasDec: 0,
      repostadoDec: 0,
      consumidoDec: 0,
      bloqueConConsumoMin: 0,
      consumoMedioLh: null,
    });
    expect(textoConsumo(t.consumoMedioLh)).toBe("—");
  });
  it("sin ningún registro", () => {
    expect(totales([], total).consumoMedioLh).toBeNull();
  });
  it("registros con bloque 0: consumo medio —, sin dividir por cero", () => {
    expect(totales([mant("a", "09:00", 5)], total).consumoMedioLh).toBeNull();
  });
});

describe("CA-13: 0:40 + 0:50 = 1:30", () => {
  it("suma en minutos y después formatea", () => {
    const t = totales([mant("a", "09:40", 1), mant("b", "09:50", 1)], total);
    expect(t.bloqueMin).toBe(90);
    expect(textoDuracion(t.bloqueMin)).toBe("1:30");
  });
});

describe("CA-14: consumo medio ≠ media de consumos", () => {
  it("litros totales entre horas de bloque totales", () => {
    // A: 1 h con 10 L (10 L/h). B: 0:30 con 15 L (30 L/h). Media de medias = 20.
    const t = totales([mant("a", "10:00", 10), mant("b", "09:30", 15)], total);
    expect(t.consumoMedioLh).toBe(16.7); // 25 L ÷ 1,5 h
    expect(t.consumoMedioLh).not.toBe(20);
  });
});

describe("repostado vacío cuenta 0", () => {
  it("un vuelo sin repostadoL suma 0", () => {
    const sin: Vuelo = { ...ej1, id: "s" };
    delete sin.repostadoL;
    expect(totales([sin], total).repostadoDec).toBe(0);
    expect(totales([sin, ej1], total).repostadoDec).toBe(400);
  });
});

describe("sin errores de coma flotante al sumar", () => {
  it("0,1 + 0,2 litros = 0,3 exacto", () => {
    const t = totales([mant("a", "09:10", 0.1), mant("b", "09:10", 0.2)], total);
    expect(t.consumidoDec).toBe(3);
  });
});

describe("periodos", () => {
  const abril = mant("m4", "09:30", 3, { fecha: "2026-04-02" });
  const otroAnio = mant("a25", "09:30", 3, { fecha: "2025-03-10" });
  const todos: Registro[] = [ej1, ej2, abril, otroAnio];
  it("enPeriodo", () => {
    expect(enPeriodo("2026-03-31", marzo)).toBe(true);
    expect(enPeriodo("2026-04-01", marzo)).toBe(false);
    expect(enPeriodo("2025-03-10", marzo)).toBe(false);
    expect(enPeriodo("2025-03-10", { tipo: "anio", anio: 2025 })).toBe(true);
  });
  it("mes, año y total suman lo que les corresponde", () => {
    expect(totales(todos, marzo).bloqueMin).toBe(120);
    expect(totales(todos, { tipo: "anio", anio: 2026 }).bloqueMin).toBe(150);
    expect(totales(todos, total).bloqueMin).toBe(180);
  });
  it("CA-15 (lógica): cambiar la fecha mueve el registro de mes", () => {
    const movido = { ...ej2, fecha: "2026-04-05" };
    expect(totales([ej1, movido], marzo).mantenimientos).toBe(0);
    expect(totales([ej1, movido], { tipo: "mes", anio: 2026, mes: 4 }).mantenimientos).toBe(1);
  });
});

describe("CA-24 (lógica): filtro por avión", () => {
  const xyz: Vuelo = { ...ej1, id: "x", matricula: "EC-XYZ", avion: "Piper PA-28" };
  const todos: Registro[] = [ej1, ej2, xyz];
  it("opciones: matrículas distintas en orden alfabético", () => {
    expect(matriculas([xyz, ej1, ej2])).toEqual(["EC-ABC", "EC-XYZ"]);
  });
  it("filtra la lista y los totales", () => {
    expect(aplicarFiltro(todos, "EC-ABC").map((r) => r.id)).toEqual(["1", "2"]);
    expect(totales(todos, total, "EC-XYZ").vuelos).toBe(1);
    expect(totales(todos, total, "EC-ABC").vuelos).toBe(1);
    expect(totales(todos, total, null).vuelos).toBe(2);
  });
  it("Todos devuelve todo", () => {
    expect(aplicarFiltro(todos, null)).toHaveLength(3);
  });
  it("si la matrícula filtrada se queda sin registros, vuelve a Todos", () => {
    expect(filtroVigente(todos, "EC-XYZ")).toBe("EC-XYZ");
    expect(filtroVigente([ej1, ej2], "EC-XYZ")).toBeNull();
    expect(filtroVigente([], null)).toBeNull();
  });
});

describe("registros con horas no válidas", () => {
  it("lanzan un error en vez de sumar un valor falso", () => {
    expect(() => totales([mant("a", "", 1)], total)).toThrow(/no válidas/);
  });
});
