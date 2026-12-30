import { describe, expect, it } from "vitest";
import { BOM_UTF8, COLUMNAS_CSV, aCsv, celdaCsv } from "../../src/domain/csv";
import type { Mantenimiento, Vuelo } from "../../src/domain/tipos";

const comun = {
  avion: "Cessna 172",
  matricula: "EC-ABC",
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
};
// Ejemplo 1 y 2 del SPEC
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

/** Separa el archivo en líneas y celdas (suficiente para estos tests: sin saltos dentro de celdas). */
function filas(csv: string): string[][] {
  return csv
    .replace(BOM_UTF8, "")
    .split("\r\n")
    .filter(Boolean)
    .map((l) => l.split(";"));
}
const columna = (fila: string[], nombre: (typeof COLUMNAS_CSV)[number]) =>
  fila[COLUMNAS_CSV.indexOf(nombre)];

describe("formato del archivo (CA-18)", () => {
  const csv = aCsv([ej1, ej2]);
  it("empieza con BOM UTF-8 y usa CRLF", () => {
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(csv.replace(/\r\n/g, "").includes("\n")).toBe(false);
  });
  it("cabecera con las 22 columnas en el orden del SPEC, separadas por punto y coma", () => {
    expect(COLUMNAS_CSV).toHaveLength(22);
    expect(filas(csv)[0]).toEqual([...COLUMNAS_CSV]);
    expect(COLUMNAS_CSV.slice(0, 4)).toEqual([
      "tipo",
      "fecha",
      "avion",
      "matricula",
    ]);
    expect(COLUMNAS_CSV.at(-1)).toBe("observaciones");
    expect(COLUMNAS_CSV[COLUMNAS_CSV.indexOf("cuentahoras_fin") + 1]).toBe("aterrizajes");
  });
  it("una fila por registro más la cabecera", () => {
    expect(filas(csv)).toHaveLength(3);
  });
  it("todas las filas tienen 22 celdas", () => {
    for (const f of filas(csv)) expect(f).toHaveLength(22);
  });
  it("conserva los acentos", () => {
    const con = aCsv([
      { ...ej1, tipoVuelo: "travesía", observaciones: "Revisión" },
    ]);
    expect(con).toContain("travesía");
    expect(con).toContain("Revisión");
  });
});

describe("valores del ejemplo 1 (vuelo)", () => {
  const f = filas(aCsv([ej1]))[1]!;
  it("campos con decimal de coma", () => {
    expect(columna(f, "cuentahoras_inicio")).toBe("1234,5");
    expect(columna(f, "cuentahoras_fin")).toBe("1235,9");
    expect(columna(f, "repostado_l")).toBe("40,0");
    expect(columna(f, "consumido_l")).toBe("28,0");
  });
  it("horas y fecha", () => {
    expect(columna(f, "tipo")).toBe("vuelo");
    expect(columna(f, "fecha")).toBe("2026-03-14");
    expect(columna(f, "hora_inicio")).toBe("10:00");
    expect(columna(f, "hora_despegue")).toBe("10:12");
    expect(columna(f, "hora_aterrizaje")).toBe("11:27");
    expect(columna(f, "hora_fin")).toBe("11:35");
  });
  it("calculados: bloque 1:35, vuelo 1:15, cuentahoras 1,4 (1:24) y consumo 17,7", () => {
    expect(columna(f, "tiempo_bloque")).toBe("1:35");
    expect(columna(f, "tiempo_vuelo")).toBe("1:15");
    expect(columna(f, "horas_cuentahoras")).toBe("1,4");
    expect(columna(f, "cuentahoras_hmm")).toBe("1:24");
    expect(columna(f, "consumo_lh")).toBe("17,7");
  });
  it("sin tipo de vuelo, aeródromos ni observaciones: vacíos", () => {
    for (const c of [
      "tipo_vuelo",
      "aerodromo_salida",
      "aerodromo_llegada",
      "observaciones",
    ] as const) {
      expect(columna(f, c)).toBe("");
    }
  });
});

describe("valores del ejemplo 2 (mantenimiento)", () => {
  const f = filas(aCsv([ej2]))[1]!;
  it("los campos que no aplican quedan vacíos", () => {
    for (const c of [
      "tipo_vuelo",
      "aerodromo_salida",
      "aerodromo_llegada",
      "repostado_l",
      "hora_despegue",
      "hora_aterrizaje",
      "tiempo_vuelo",
    ] as const) {
      expect(columna(f, c), c).toBe("");
    }
  });
  it("calculados: bloque 0:25, cuentahoras 0,4 (0:24) y consumo 14,4", () => {
    expect(columna(f, "tipo")).toBe("mantenimiento");
    expect(columna(f, "tiempo_bloque")).toBe("0:25");
    expect(columna(f, "horas_cuentahoras")).toBe("0,4");
    expect(columna(f, "cuentahoras_hmm")).toBe("0:24");
    expect(columna(f, "consumo_lh")).toBe("14,4");
  });
});

describe("casos especiales", () => {
  it("bloque 0: el consumo queda vacío, sin error", () => {
    const f = filas(aCsv([{ ...ej2, horaFin: "09:00" }]))[1]!;
    expect(columna(f, "tiempo_bloque")).toBe("0:00");
    expect(columna(f, "consumo_lh")).toBe("");
  });
  it("ordena cronológicamente", () => {
    const f = filas(aCsv([ej2, ej1]))
      .slice(1)
      .map((x) => columna(x, "fecha"));
    expect(f).toEqual(["2026-03-14", "2026-03-20"]);
  });
  it("sin registros: solo la cabecera", () => {
    expect(filas(aCsv([]))).toHaveLength(1);
  });
});

describe("celdaCsv: comillas", () => {
  it("texto normal sin cambios", () => {
    expect(celdaCsv("Cessna 172")).toBe("Cessna 172");
  });
  it("punto y coma, comillas y saltos de línea van entre comillas dobles", () => {
    expect(celdaCsv("a;b")).toBe('"a;b"');
    expect(celdaCsv('dijo "hola"')).toBe('"dijo ""hola"""');
    expect(celdaCsv("línea1\nlínea2")).toBe('"línea1\nlínea2"');
  });
  it("una observación con punto y coma no rompe las columnas", () => {
    const csv = aCsv([{ ...ej2, observaciones: "aceite; filtros" }]);
    expect(csv).toContain('"aceite; filtros"');
  });
});
