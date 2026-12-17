import { describe, expect, it } from "vitest";
import {
  ULTIMOS_REGISTROS,
  consumoMedioPorMes,
  consumoPorRegistro,
  horasPorAvion,
  horasPorMes,
  textoEjeHoras,
} from "../../src/domain/graficos";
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
const xyz: Vuelo = {
  ...ej1,
  id: "3",
  matricula: "EC-XYZ",
  avion: "Piper PA-28",
  fecha: "2026-05-02",
  horaInicio: "08:00",
  horaDespegue: "08:05",
  horaAterrizaje: "09:05",
  horaFin: "09:10",
  cuentahorasInicio: 500,
  cuentahorasFin: 501.2,
  consumidoL: 12,
};
const todos: Registro[] = [ej1, ej2, xyz];

const marzo = (
  serie: Parameters<typeof horasPorMes>[2],
  regs: Registro[] = todos,
  filtro: string | null = null,
) => horasPorMes(regs, 2026, serie, filtro)[2]!;

describe("CA-25: horas por mes (6.4.1)", () => {
  it("12 barras, de enero a diciembre", () => {
    const b = horasPorMes(todos, 2026, "bloque", null);
    expect(b.map((x) => x.mes)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
  });
  it("marzo de 2026 con los ejemplos 1 y 2: Bloque 2:00, Vuelo 1:15, Cuentahoras 1,8 h (1:48)", () => {
    const solo = [ej1, ej2];
    expect(marzo("bloque", solo).texto).toBe("2:00");
    expect(marzo("vuelo", solo).texto).toBe("1:15");
    expect(marzo("cuentahoras", solo).texto).toBe("1,8 h (1:48)");
  });
  it("los valores son enteros: minutos para bloque y vuelo, décimas para cuentahoras", () => {
    const solo = [ej1, ej2];
    expect(marzo("bloque", solo).valor).toBe(120);
    expect(marzo("vuelo", solo).valor).toBe(75);
    expect(marzo("cuentahoras", solo).valor).toBe(18);
  });
  it("usa las mismas sumas que Totales: 0:40 + 0:50 = 1:30", () => {
    const a = { ...ej2, id: "a", horaFin: "09:40" };
    const b = { ...ej2, id: "b", horaFin: "09:50" };
    expect(marzo("bloque", [a, b]).texto).toBe("1:30");
  });
  it("los meses sin registros valen 0", () => {
    const b = horasPorMes([ej1, ej2], 2026, "bloque", null);
    expect(b.filter((x) => x.valor === 0)).toHaveLength(11);
    expect(b[0]!.texto).toBe("0:00");
  });
  it("solo cuenta el año elegido", () => {
    expect(
      horasPorMes([ej1], 2025, "bloque", null).every((x) => x.valor === 0),
    ).toBe(true);
  });
  it("respeta el filtro por avión", () => {
    expect(horasPorMes(todos, 2026, "bloque", "EC-XYZ")[4]!.texto).toBe("1:10");
    expect(horasPorMes(todos, 2026, "bloque", "EC-XYZ")[2]!.valor).toBe(0);
    expect(horasPorMes(todos, 2026, "bloque", "EC-ABC")[4]!.valor).toBe(0);
  });
  it("etiquetas del eje", () => {
    expect(textoEjeHoras(120, "bloque")).toBe("2:00");
    expect(textoEjeHoras(75, "vuelo")).toBe("1:15");
    expect(textoEjeHoras(18, "cuentahoras")).toBe("1,8");
  });
});

describe("CA-26: consumo medio por mes (6.4.2)", () => {
  it("marzo de 2026 muestra 17,0 L/h, y los meses sin registros no tienen punto", () => {
    const p = consumoMedioPorMes([ej1, ej2], 2026, null);
    expect(p[2]).toEqual({ mes: 3, valor: 17, texto: "17,0 L/h" });
    expect(p.filter((x) => x.valor === null)).toHaveLength(11);
    expect(p[0]!.valor).toBeNull();
  });
  it("es litros del mes entre horas de bloque del mes, no la media de consumos (CA-14)", () => {
    const a = { ...ej2, id: "a", horaFin: "10:00", consumidoL: 10 }; // 10 L/h
    const b = { ...ej2, id: "b", horaFin: "09:30", consumidoL: 15 }; // 30 L/h
    expect(consumoMedioPorMes([a, b], 2026, null)[2]!.valor).toBe(16.7);
  });
  it("un mes con registros de bloque 0 no tiene punto", () => {
    const cero = { ...ej2, horaFin: "09:00" };
    expect(consumoMedioPorMes([cero], 2026, null)[2]!.valor).toBeNull();
  });
  it("respeta el filtro", () => {
    expect(consumoMedioPorMes(todos, 2026, "EC-XYZ")[4]!.valor).toBe(10.3);
    expect(consumoMedioPorMes(todos, 2026, "EC-XYZ")[2]!.valor).toBeNull();
  });
});

describe("CA-27: consumo por registro (6.4.3)", () => {
  it("17,7 para el ejemplo 1 y 14,4 para el ejemplo 2, con tipo distinto", () => {
    const p = consumoPorRegistro([ej1, ej2], null);
    expect(p.map((x) => [x.id, x.tipo, x.texto])).toEqual([
      ["1", "vuelo", "17,7 L/h"],
      ["2", "mantenimiento", "14,4 L/h"],
    ]);
    expect(p.map((x) => x.valor)).toEqual([17.7, 14.4]);
  });
  it("orden por fecha y hora de inicio, venga como venga la entrada", () => {
    expect(consumoPorRegistro([ej2, ej1], null).map((x) => x.id)).toEqual([
      "1",
      "2",
    ]);
  });
  it("un registro con bloque 0 no aparece", () => {
    const cero = { ...ej2, id: "cero", horaFin: "09:00" };
    expect(consumoPorRegistro([ej1, cero], null).map((x) => x.id)).toEqual([
      "1",
    ]);
  });
  it("solo los últimos 30 registros", () => {
    const muchos: Vuelo[] = Array.from({ length: 35 }, (_, i) => ({
      ...ej1,
      id: `r${String(i).padStart(2, "0")}`,
      fecha: `2026-01-${String(i + 1).padStart(2, "0")}`,
    }));
    const p = consumoPorRegistro(muchos, null);
    expect(ULTIMOS_REGISTROS).toBe(30);
    expect(p).toHaveLength(30);
    expect(p[0]!.id).toBe("r05");
    expect(p.at(-1)!.id).toBe("r34");
  });
  it("los últimos 30 se toman antes de quitar los de bloque 0", () => {
    const regs: Registro[] = Array.from({ length: 30 }, (_, i) => ({
      ...ej2,
      id: `m${String(i).padStart(2, "0")}`,
      fecha: `2026-02-${String(i + 1).padStart(2, "0")}`,
      horaFin: i === 29 ? "09:00" : "09:25",
    }));
    expect(consumoPorRegistro(regs, null)).toHaveLength(29);
  });
  it("no modifica la lista de entrada", () => {
    const entrada = [ej2, ej1];
    consumoPorRegistro(entrada, null);
    expect(entrada.map((r) => r.id)).toEqual(["2", "1"]);
  });
  it("respeta el filtro y el título identifica el registro", () => {
    expect(consumoPorRegistro(todos, "EC-XYZ").map((x) => x.id)).toEqual(["3"]);
    expect(consumoPorRegistro([ej1], null)[0]!.titulo).toBe(
      "14/03/2026 · EC-ABC",
    );
  });
});

describe("CA-28: horas por avión (6.4.4)", () => {
  it("tiempo de bloque total de cada matrícula, de mayor a menor", () => {
    expect(horasPorAvion(todos)).toEqual([
      { matricula: "EC-ABC", bloqueMin: 120, texto: "2:00" },
      { matricula: "EC-XYZ", bloqueMin: 70, texto: "1:10" },
    ]);
  });
  it("ordena de mayor a menor aunque el orden alfabético sea otro", () => {
    const grande = { ...xyz, id: "g", horaFin: "12:00" };
    expect(horasPorAvion([ej1, grande]).map((x) => x.matricula)).toEqual([
      "EC-XYZ",
      "EC-ABC",
    ]);
  });
  it("suma todos los registros de todos los años", () => {
    const viejo = { ...ej1, id: "v", fecha: "2024-06-01" };
    expect(horasPorAvion([ej1, viejo])[0]!.bloqueMin).toBe(190);
  });
  it("no recibe filtro: siempre muestra todos los aviones", () => {
    expect(horasPorAvion.length).toBe(1);
    expect(horasPorAvion(todos)).toHaveLength(2);
  });
});

describe("CA-29: sin registros", () => {
  it("las series quedan vacías o sin valores", () => {
    expect(
      horasPorMes([], 2026, "bloque", null).every((b) => b.valor === 0),
    ).toBe(true);
    expect(
      consumoMedioPorMes([], 2026, null).every((p) => p.valor === null),
    ).toBe(true);
    expect(consumoPorRegistro([], null)).toEqual([]);
    expect(horasPorAvion([])).toEqual([]);
  });
});
