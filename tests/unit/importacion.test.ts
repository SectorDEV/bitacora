import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { BitacoraDB } from "../../src/data/db";
import {
  guardarRegistro,
  importarFilas,
  leerTodo,
  listarAviones,
} from "../../src/data/repositorio";
import { aCsv } from "../../src/domain/csv";
import {
  conservarDetalles,
  construirRegistro,
  formularioDesdeRegistro,
} from "../../src/domain/formulario";
import { textoTotales } from "../../src/domain/formato";
import {
  claveDuplicado,
  leerCsv,
  normalizarFecha,
  prepararImportacion,
} from "../../src/domain/importacion";
import type { Mantenimiento, Registro, Vuelo } from "../../src/domain/tipos";
import { totales } from "../../src/domain/totales";

const HOY = "2026-12-17";
const CAB_MIN =
  "tipo;fecha;avion;matricula;hora_inicio;cuentahoras_inicio;hora_despegue;hora_aterrizaje;hora_fin;cuentahoras_fin;consumido_l";

const comun = {
  avion: "Cessna 172",
  matricula: "EC-ABC",
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
};
// Ejemplo 1 (con todos los campos opcionales) y ejemplo 2 del SPEC
const ej1: Vuelo = {
  ...comun,
  id: "id-1",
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
  tipoVuelo: "travesía",
  aerodromoSalida: "LECU",
  aerodromoLlegada: "LEVS",
  observaciones: 'Vuelo; con "comillas"\ny un salto de línea',
};
const ej2: Mantenimiento = {
  ...comun,
  id: "id-2",
  tipo: "mantenimiento",
  fecha: "2026-03-20",
  horaInicio: "09:00",
  horaFin: "09:25",
  cuentahorasInicio: 1235.9,
  cuentahorasFin: 1236.3,
  consumidoL: 6,
  observaciones: "Aceite y filtros",
};
const otro: Vuelo = {
  ...comun,
  id: "id-3",
  tipo: "vuelo",
  fecha: "2026-04-01",
  avion: "Piper PA-28",
  matricula: "EC-XYZ",
  horaInicio: "08:00",
  horaDespegue: "08:05",
  horaAterrizaje: "09:05",
  horaFin: "09:10",
  cuentahorasInicio: 500,
  cuentahorasFin: 501.2,
  consumidoL: 12,
};

let contador = 0;
const id = () => `nuevo-${++contador}`;
const AHORA = "2026-12-17T10:00:00Z";

function leer(csv: string) {
  const r = leerCsv(csv, HOY);
  if (!r.ok) throw new Error("CSV no válido: " + JSON.stringify(r.errores));
  return r.borradores;
}
const errores = (csv: string) => {
  const r = leerCsv(csv, HOY);
  return r.ok ? [] : r.errores;
};
/** Registros que resultan de importar: sin id ni marcas de tiempo, para comparar contenido. */
function importar(csv: string, existentes: Registro[] = []) {
  contador = 0;
  return prepararImportacion(
    leer(csv),
    existentes,
    new Set(existentes.map((r) => r.matricula)),
    id,
    AHORA,
  );
}
const sinIds = (rs: Registro[]) =>
  rs
    .map(({ id: _i, creadoEn: _c, actualizadoEn: _a, ...resto }) => resto)
    .sort((a, b) =>
      (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio),
    );

describe("CA-30: exportar, importar y recuperar lo mismo", () => {
  const originales: Registro[] = [ej1, ej2, otro];
  it("mismos valores en todos los campos salvo id y marcas de tiempo", () => {
    const r = importar(aCsv(originales));
    expect(r.omitidos).toBe(0);
    expect(sinIds(r.nuevos)).toEqual(sinIds(originales));
  });
  it("cada registro recibe un id nuevo y las marcas de tiempo del momento de la importación", () => {
    const r = importar(aCsv(originales));
    expect(r.nuevos.map((x) => x.id).sort()).toEqual([
      "nuevo-1",
      "nuevo-2",
      "nuevo-3",
    ]);
    for (const x of r.nuevos) {
      expect(x.creadoEn).toBe(AHORA);
      expect(x.actualizadoEn).toBe(AHORA);
    }
  });
  it("los mismos totales", () => {
    const r = importar(aCsv(originales));
    const marzo = { tipo: "mes", anio: 2026, mes: 3 } as const;
    expect(textoTotales(totales(r.nuevos, marzo))).toEqual(
      textoTotales(totales(originales, marzo)),
    );
    expect(textoTotales(totales(r.nuevos, { tipo: "total" }))).toEqual(
      textoTotales(totales(originales, { tipo: "total" })),
    );
  });
  it("conserva los acentos, punto y coma, comillas y saltos de línea de los textos", () => {
    const r = importar(aCsv([ej1]));
    const v = r.nuevos[0] as Vuelo;
    expect(v.tipoVuelo).toBe("travesía");
    expect(v.observaciones).toBe('Vuelo; con "comillas"\ny un salto de línea');
  });
  it("un archivo solo con la cabecera no importa nada y no es un error", () => {
    expect(importar(aCsv([])).nuevos).toEqual([]);
  });
  it("los aviones nuevos se añaden al catálogo", () => {
    expect(
      importar(aCsv(originales))
        .avionesNuevos.map((a) => a.matricula)
        .sort(),
    ).toEqual(["EC-ABC", "EC-XYZ"]);
    expect(
      importar(aCsv(originales), [ej1]).avionesNuevos.map((a) => a.matricula),
    ).toEqual(["EC-XYZ"]);
  });
});

describe("lectura del archivo", () => {
  const fila1 =
    "vuelo;2026-03-14;Cessna 172;EC-ABC;10:00;1234,5;10:12;11:27;11:35;1235,9;28,0";
  const csv = (...filas: string[]) => [CAB_MIN, ...filas].join("\r\n");
  it("con o sin BOM, CRLF o LF", () => {
    expect(leer(csv(fila1))).toHaveLength(1);
    expect(leer("﻿" + csv(fila1))).toHaveLength(1);
    expect(leer(csv(fila1).replace(/\r\n/g, "\n"))).toHaveLength(1);
    expect(leer(csv(fila1) + "\r\n")).toHaveLength(1);
    expect(leer(csv(fila1) + "\r\n\r\n\r\n")).toHaveLength(1); // líneas en blanco al final
  });
  it("las columnas se identifican por nombre, en cualquier orden", () => {
    const cols = CAB_MIN.split(";");
    const vals = fila1.split(";");
    const orden = [10, 3, 0, 5, 1, 2, 4, 6, 7, 8, 9];
    const csvOrdenado = [
      orden.map((i) => cols[i]).join(";"),
      orden.map((i) => vals[i]).join(";"),
    ].join("\r\n");
    expect(importar(csvOrdenado).nuevos).toEqual(importar(csv(fila1)).nuevos);
  });
  it("ignora las columnas desconocidas", () => {
    const r = importar(`${CAB_MIN};color\r\n${fila1};rojo`);
    expect(r.nuevos).toHaveLength(1);
  });
  it("los nombres de columna no distinguen mayúsculas", () => {
    expect(
      importar(csv(fila1).replace(CAB_MIN, CAB_MIN.toUpperCase())).nuevos,
    ).toHaveLength(1);
  });
  it("las columnas opcionales pueden faltar", () => {
    const r = importar(csv(fila1));
    expect(r.nuevos[0]).not.toHaveProperty("repostadoL");
    expect(r.nuevos[0]).not.toHaveProperty("observaciones");
  });
  it("el tipo no distingue mayúsculas", () => {
    expect(importar(csv(fila1.replace("vuelo", "VUELO"))).nuevos[0]!.tipo).toBe(
      "vuelo",
    );
    expect(
      importar(
        csv("Mantenimiento;2026-03-20;Cessna;EC-ABC;09:00;1;;;09:25;1,4;6"),
      ).nuevos[0]!.tipo,
    ).toBe("mantenimiento");
  });
  it("normaliza la matrícula a mayúsculas", () => {
    expect(
      importar(csv(fila1.replace("EC-ABC", " ec-abc "))).nuevos[0]!.matricula,
    ).toBe("EC-ABC");
  });
  it("comillas: celdas con punto y coma, comillas dobladas y saltos de línea", () => {
    const fila = fila1 + ';;;;;"a;b ""c""\r\nd"';
    const r = importar(
      `${CAB_MIN};tipo_vuelo;aerodromo_salida;aerodromo_llegada;repostado_l;observaciones\r\n${fila}`,
    );
    expect(r.nuevos[0]!.observaciones).toBe('a;b "c"\nd');
  });
});

describe("CA-33: formatos de un CSV reabierto y guardado en Excel", () => {
  it("fechas dd/mm/aaaa, horas H:mm y decimales con punto", () => {
    const r = importar(
      `${CAB_MIN}\r\nvuelo;14/03/2026;Cessna 172;EC-ABC;9:00;1234.5;9:12;10:27;10:35;1235.9;28.0`,
    );
    expect(r.nuevos[0]).toMatchObject({
      fecha: "2026-03-14",
      horaInicio: "09:00",
      horaDespegue: "09:12",
      horaAterrizaje: "10:27",
      horaFin: "10:35",
      cuentahorasInicio: 1234.5,
      cuentahorasFin: 1235.9,
      consumidoL: 28,
    });
  });
  it("normalizarFecha", () => {
    expect(normalizarFecha("14/03/2026")).toBe("2026-03-14");
    expect(normalizarFecha("4/3/2026")).toBe("2026-03-04");
    expect(normalizarFecha("2026-03-14")).toBe("2026-03-14");
    expect(normalizarFecha("marzo")).toBe("marzo");
  });
  it("los decimales con coma y con punto dan lo mismo", () => {
    const a = importar(
      `${CAB_MIN}\r\nvuelo;2026-03-14;C;EC-ABC;10:00;1234,5;10:12;11:27;11:35;1235,9;28,0`,
    );
    const b = importar(
      `${CAB_MIN}\r\nvuelo;2026-03-14;C;EC-ABC;10:00;1234.5;10:12;11:27;11:35;1235.9;28.0`,
    );
    expect(a.nuevos).toEqual(b.nuevos);
  });
});

describe("CA-34: las columnas calculadas se ignoran y se recalculan", () => {
  it("un CSV con calculadas incorrectas se importa igual", () => {
    const csv = aCsv([ej1]);
    const [cab, fila] = csv.replace("﻿", "").split("\r\n") as [string, string];
    const cols = cab.split(";");
    const celdas = fila.split(";");
    for (const c of [
      "tiempo_bloque",
      "tiempo_vuelo",
      "horas_cuentahoras",
      "cuentahoras_hmm",
      "consumo_lh",
    ]) {
      celdas[cols.indexOf(c)] = "999";
    }
    // la observación tiene un salto de línea entre comillas: se reconstruye entera
    const malo =
      [cab, celdas.join(";")].join("\r\n") +
      csv.slice(csv.indexOf(fila) + fila.length);
    const r = importar(malo);
    expect(sinIds(r.nuevos)).toEqual(
      sinIds([{ ...ej1, observaciones: ej1.observaciones }]),
    );
    // y los valores mostrados son los recalculados
    expect(
      textoTotales(totales(r.nuevos, { tipo: "total" })).consumoMedio,
    ).toBe("17,7 L/h");
  });
});

describe("CA-35: falta una columna obligatoria", () => {
  it("el error nombra la columna y no importa nada", () => {
    const csv =
      CAB_MIN.replace(";matricula", "") +
      "\r\nvuelo;2026-03-14;Cessna;10:00;1234,5;10:12;11:27;11:35;1235,9;28,0";
    const e = errores(csv);
    expect(e).toEqual([
      {
        linea: 1,
        columna: "matricula",
        motivo: "Falta la columna obligatoria.",
      },
    ]);
  });
  it("lista todas las que faltan", () => {
    expect(
      errores("tipo;fecha\r\nvuelo;2026-03-14").map((x) => x.columna),
    ).toEqual([
      "avion",
      "matricula",
      "hora_inicio",
      "cuentahoras_inicio",
      "hora_despegue",
      "hora_aterrizaje",
      "hora_fin",
      "cuentahoras_fin",
      "consumido_l",
    ]);
  });
  it("archivo vacío", () => {
    expect(errores("")[0]!.motivo).toMatch(/vacío/);
    expect(errores("﻿\r\n\r\n")[0]!.motivo).toMatch(/vacío/);
  });
  it("hora_despegue y hora_aterrizaje también son columnas obligatorias", () => {
    expect(
      errores(CAB_MIN.replace(";hora_despegue", "") + "\r\n").map(
        (x) => x.columna,
      ),
    ).toEqual(["hora_despegue"]);
  });
});

describe("CA-32: errores con línea, columna y motivo (todo o nada)", () => {
  const buena = (n: number) =>
    `vuelo;2026-03-1${n};Cessna;EC-ABC;10:00;${1000 + n},0;10:12;11:27;11:35;${1001 + n},0;28,0`;
  it("hora_fin menor que hora_inicio en la línea 5: ni siquiera se importan las filas válidas", () => {
    const mala =
      "vuelo;2026-03-14;Cessna;EC-ABC;10:00;1234,5;10:12;11:27;09:00;1235,9;28,0";
    const csv = [CAB_MIN, buena(1), buena(2), buena(3), mala, buena(4)].join(
      "\r\n",
    );
    const e = errores(csv);
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ linea: 5, columna: "horas" });
    expect(e[0]!.motivo).toMatch(/medianoche/);
    expect(leerCsv(csv, HOY).ok).toBe(false);
  });
  it("cada error indica su línea y su columna", () => {
    const csv = [
      CAB_MIN,
      buena(1),
      "vuelo;2026-03-14;Cessna;EC-ABC;10:00;1234,5;10:12;11:27;11:35;1235,95;28,0", // línea 3: E6
      "vuelo;2099-01-01;Cessna;EC-ABC;10:00;1234,5;10:12;11:27;11:35;1235,9;28,0", // línea 4: E7
      "vuelo;2026-03-14;;EC-ABC;10:00;1234,5;10:12;11:27;11:35;1235,9;28,0", // línea 5: E8
      "vuelo;2026-03-14;Cessna;EC-ABC;25:00;1234,5;10:12;11:27;11:35;1235,9;28,0", // línea 6: E2
      "vuelo;2026-03-14;Cessna;EC-ABC;10:00;1236,0;10:12;11:27;11:35;1235,9;28,0", // línea 7: E5
      "vuelo;2026-03-14;Cessna;EC-ABC;10:00;1234,5;10:12;11:27;11:35;1235,9;-1", // línea 8: E6
    ].join("\r\n");
    expect(errores(csv).map((x) => [x.linea, x.columna])).toEqual([
      [3, "cuentahoras_fin"],
      [4, "fecha"],
      [5, "avion"],
      [6, "hora_inicio"],
      [7, "cuentahoras_fin"],
      [8, "consumido_l"],
    ]);
  });
  it("un mantenimiento: E4 y los campos de vuelo se ignoran", () => {
    expect(
      errores(
        `${CAB_MIN}\r\nmantenimiento;2026-03-20;C;EC-ABC;09:25;1;;;09:00;1,4;6`,
      )[0],
    ).toMatchObject({ linea: 2, columna: "horas" });
    expect(
      errores(
        `${CAB_MIN}\r\nmantenimiento;2026-03-20;C;EC-ABC;09:00;1235,9;zz;99:99;09:25;1236,3;6`,
      ),
    ).toEqual([]);
  });
  it("tipo desconocido", () => {
    expect(
      errores(
        `${CAB_MIN}\r\nglobo;2026-03-20;C;EC-ABC;09:00;1;;;09:25;1,4;6`,
      )[0],
    ).toMatchObject({ linea: 2, columna: "tipo" });
  });
  it("E9: tipo de vuelo, aeródromo de más de 40 y observaciones de más de 500", () => {
    const base =
      "vuelo;2026-03-14;C;EC-ABC;10:00;1234,5;10:12;11:27;11:35;1235,9;28,0";
    const cab = `${CAB_MIN};tipo_vuelo;aerodromo_salida;aerodromo_llegada;observaciones`;
    const e = (extra: string) =>
      errores(`${cab}\r\n${base};${extra}`).map((x) => x.columna);
    expect(e("acrobacia;;;")).toEqual(["tipo_vuelo"]);
    expect(e(`;${"x".repeat(41)};;`)).toEqual(["aerodromo_salida"]);
    expect(e(`;;${"x".repeat(41)};`)).toEqual(["aerodromo_llegada"]);
    expect(e(`;;;${"x".repeat(501)}`)).toEqual(["observaciones"]);
    expect(e(`TRAVESÍA;${"x".repeat(40)};LEVS;ok`)).toEqual([]);
  });
  it("comillas sin cerrar", () => {
    expect(errores(`${CAB_MIN}\r\nvuelo;"abierta`)[0]!.motivo).toMatch(
      /Comillas/,
    );
  });
  it("filas con menos celdas de las esperadas dan errores de campos que faltan", () => {
    expect(errores(`${CAB_MIN}\r\nvuelo;2026-03-14`).length).toBeGreaterThan(3);
  });
  it("la línea cuenta los saltos de línea dentro de comillas", () => {
    const cab = `${CAB_MIN};observaciones`;
    const ok =
      'vuelo;2026-03-14;C;EC-ABC;10:00;1234,5;10:12;11:27;11:35;1235,9;28,0;"a\r\nb\r\nc"';
    const mala =
      "vuelo;2026-03-14;C;EC-ABC;10:00;1234,5;10:12;11:27;09:00;1235,9;28,0;";
    expect(errores([cab, ok, mala].join("\r\n"))[0]!.linea).toBe(5);
  });
});

describe("duplicados por contenido", () => {
  const fila = (extra = "") =>
    `vuelo;2026-03-14;Cessna;EC-ABC;10:00;1234,5;10:12;11:27;11:35;1235,9;28,0${extra}`;
  it("claveDuplicado normaliza horas y matrícula", () => {
    expect(
      claveDuplicado("vuelo", "2026-03-14", "ec-abc ", "9:00", "10:05"),
    ).toBe(claveDuplicado("vuelo", "2026-03-14", "EC-ABC", "09:00", "10:05"));
  });
  it("una fila repetida dentro del archivo se omite", () => {
    const r = importar([CAB_MIN, fila(), fila()].join("\r\n"));
    expect(r.nuevos).toHaveLength(1);
    expect(r.omitidos).toBe(1);
  });
  it("una fila igual a un registro existente se omite y el existente no se toca", () => {
    const r = importar(
      [CAB_MIN, fila(";;;;;")]
        .join("\r\n")
        .replace(CAB_MIN, CAB_MIN + ";a;b;c;d;e"),
      [{ ...ej1, consumidoL: 99 }],
    );
    expect(r.nuevos).toHaveLength(0);
    expect(r.omitidos).toBe(1);
  });
  it("cambia una de las cinco claves: ya no es duplicado", () => {
    const base = [CAB_MIN, fila()].join("\r\n");
    const existente: Registro = { ...ej1, tipoVuelo: undefined } as Vuelo;
    for (const cambio of [
      { fecha: "2026-03-15" },
      { matricula: "EC-XYZ" },
      { horaInicio: "10:01" },
      { horaFin: "11:36" },
    ]) {
      expect(
        importar(base, [{ ...existente, ...cambio } as Registro]).nuevos,
      ).toHaveLength(1);
    }
    expect(
      importar(base, [
        {
          ...existente,
          ...ej2,
          id: "m",
          fecha: ej1.fecha,
          horaInicio: ej1.horaInicio,
          horaFin: ej1.horaFin,
        },
      ]).nuevos,
    ).toHaveLength(1); // otro tipo
  });
  it("las demás columnas no cuentan: distinto consumo, mismo duplicado", () => {
    const existente = importar([CAB_MIN, fila()].join("\r\n")).nuevos[0]!;
    const r = importar([CAB_MIN, fila().replace("28,0", "35,0")].join("\r\n"), [
      existente,
    ]);
    expect(r.omitidos).toBe(1);
  });
});

let n = 0;
let db: BitacoraDB;
beforeEach(() => {
  db = new BitacoraDB(`importacion-${n++}`);
});

describe("CA-31: importar dos veces el mismo CSV", () => {
  it("la segunda vez informa de 0 añadidos y no duplica", async () => {
    const borradores = leer(aCsv([ej1, ej2, otro]));
    expect(
      await importarFilas(db, borradores, () => crypto.randomUUID(), AHORA),
    ).toEqual({ anadidos: 3, omitidos: 0, avionesNuevos: 2 });
    expect(
      await importarFilas(db, borradores, () => crypto.randomUUID(), AHORA),
    ).toEqual({ anadidos: 0, omitidos: 3, avionesNuevos: 0 });
    expect(await db.registros.count()).toBe(3);
    expect(await db.aviones.count()).toBe(2);
  });
});

describe("CA-30 con la base: exportar, borrar todo e importar", () => {
  it("deja los mismos registros y los mismos totales", async () => {
    for (const r of [ej1, ej2, otro]) await guardarRegistro(db, r);
    const antes = await leerTodo(db);
    const csv = aCsv(antes.registros);

    await db.registros.clear();
    await db.aviones.clear();
    const r = await importarFilas(
      db,
      leer(csv),
      () => crypto.randomUUID(),
      AHORA,
    );
    expect(r.anadidos).toBe(3);

    const despues = await leerTodo(db);
    expect(sinIds(despues.registros)).toEqual(sinIds(antes.registros));
    expect(textoTotales(totales(despues.registros, { tipo: "total" }))).toEqual(
      textoTotales(totales(antes.registros, { tipo: "total" })),
    );
    expect((await listarAviones(db)).map((a) => a.matricula).sort()).toEqual([
      "EC-ABC",
      "EC-XYZ",
    ]);
  });
  it("fusiona con lo que ya hay sin tocarlo", async () => {
    await guardarRegistro(db, { ...ej1, consumidoL: 99 });
    const r = await importarFilas(
      db,
      leer(aCsv([ej1, ej2])),
      () => crypto.randomUUID(),
      AHORA,
    );
    expect(r).toEqual({ anadidos: 1, omitidos: 1, avionesNuevos: 0 });
    expect((await db.registros.get("id-1"))?.consumidoL).toBe(99);
  });
});

describe("conservar los detalles al editar un vuelo importado", () => {
  it("el formulario no maneja tipo de vuelo ni aeródromos: se conservan al guardar", () => {
    const f = { ...formularioDesdeRegistro(ej1), consumidoL: "30,0" };
    const sinDetalles = construirRegistro(f, ej1.id, "t", ej1.creadoEn);
    expect(sinDetalles).not.toHaveProperty("tipoVuelo");
    const guardado = conservarDetalles(sinDetalles, ej1) as Vuelo;
    expect(guardado).toMatchObject({
      tipoVuelo: "travesía",
      aerodromoSalida: "LECU",
      aerodromoLlegada: "LEVS",
      consumidoL: 30,
    });
  });
  it("sin original o en mantenimientos no cambia nada", () => {
    const m = construirRegistro(formularioDesdeRegistro(ej2), "x", "t");
    expect(conservarDetalles(m, undefined)).toBe(m);
    expect(conservarDetalles(m, ej2)).toBe(m);
    const v = construirRegistro(formularioDesdeRegistro(otro), "x", "t");
    expect(conservarDetalles(v, otro)).toEqual(v);
  });
  it("si se cambia un vuelo a mantenimiento no arrastra los detalles", () => {
    const m = construirRegistro(
      { ...formularioDesdeRegistro(ej1), tipo: "mantenimiento" },
      ej1.id,
      "t",
    );
    expect(conservarDetalles(m, ej1)).toBe(m);
  });
});
