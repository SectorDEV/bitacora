// Número de aterrizajes de un vuelo: guardado, copia JSON, CSV, totales y migración a la v2.
import "fake-indexeddb/auto";
import Dexie from "dexie";
import { describe, expect, it } from "vitest";
import { BitacoraDB } from "../../src/data/db";
import { crearCopia, validarCopia } from "../../src/domain/copia";
import { COLUMNAS_CSV, aCsv } from "../../src/domain/csv";
import { leerCsv, prepararImportacion } from "../../src/domain/importacion";
import type { Registro, Vuelo } from "../../src/domain/tipos";
import { totales } from "../../src/domain/totales";

const HOY = "2026-12-17";
const vuelo: Vuelo = {
  id: "v1", tipo: "vuelo", fecha: "2026-03-14", avion: "Cessna 172", matricula: "EC-ABC",
  horaInicio: "10:00", horaDespegue: "10:12", horaAterrizaje: "11:27", horaFin: "11:35",
  cuentahorasInicio: 1234.5, cuentahorasFin: 1235.9, consumidoL: 28, aterrizajes: 3,
  creadoEn: "2026-03-14T12:00:00Z", actualizadoEn: "2026-03-14T12:00:00Z",
};
const antiguo: Vuelo = (() => {
  const { aterrizajes: _omitido, ...resto } = vuelo;
  return { ...resto, id: "v0", fecha: "2026-03-10" };
})();
const marzo = { tipo: "mes", anio: 2026, mes: 3 } as const;
const archivo = (c: unknown) => JSON.parse(JSON.stringify(c));

describe("copia JSON", () => {
  it("ida y vuelta conserva los aterrizajes", () => {
    const r = validarCopia(archivo(crearCopia([vuelo], [], "x")), HOY);
    expect(r.ok && r.copia.registros[0]).toMatchObject({ aterrizajes: 3 });
  });
  it("una copia antigua (v1) sin aterrizajes se restaura, con ese dato en blanco", () => {
    const vieja = { ...crearCopia([antiguo], [], "x"), version: 1 };
    const r = validarCopia(archivo(vieja), HOY);
    expect(r.ok).toBe(true);
    expect(r.ok && "aterrizajes" in r.copia.registros[0]!).toBe(false);
  });
  it.each([0, 1.5, 100, -2])("rechaza aterrizajes = %s", (n) => {
    const r = validarCopia(archivo(crearCopia([{ ...vuelo, aterrizajes: n }], [], "x")), HOY);
    expect(r.ok).toBe(false);
  });
});

describe("CSV", () => {
  it("exporta la columna aterrizajes (vacía si no hay dato)", () => {
    const filas = aCsv([vuelo, antiguo]).trim().split("\r\n").map((l) => l.split(";"));
    const i = COLUMNAS_CSV.indexOf("aterrizajes");
    expect(filas[0]![i]).toBe("aterrizajes");
    expect(filas.slice(1).map((f) => f[i]).sort()).toEqual(["", "3"]);
  });
  it("importa un CSV exportado y conserva los aterrizajes", () => {
    const l = leerCsv(aCsv([vuelo, antiguo]), HOY);
    expect(l.ok).toBe(true);
    if (!l.ok) return;
    let n = 0;
    const p = prepararImportacion(l.borradores, [], new Set(), () => `n${n++}`, "2026-12-17T10:00:00Z");
    const por = Object.fromEntries(p.nuevos.map((r) => [r.fecha, (r as Vuelo).aterrizajes]));
    expect(por).toEqual({ "2026-03-14": 3, "2026-03-10": undefined });
  });
  it("un CSV sin la columna aterrizajes se importa igual (columna opcional)", () => {
    const csv =
      "tipo;fecha;avion;matricula;hora_inicio;cuentahoras_inicio;hora_despegue;hora_aterrizaje;hora_fin;cuentahoras_fin;consumido_l\r\n" +
      "vuelo;14/03/2026;Cessna 172;EC-ABC;10:00;1234,5;10:12;11:27;11:35;1235,9;28,0\r\n";
    expect(leerCsv(csv, HOY).ok).toBe(true);
  });
  it("un valor de aterrizajes no válido se rechaza con su línea y columna", () => {
    const csv =
      "tipo;fecha;avion;matricula;hora_inicio;cuentahoras_inicio;hora_despegue;hora_aterrizaje;hora_fin;cuentahoras_fin;aterrizajes;consumido_l\r\n" +
      "vuelo;14/03/2026;Cessna 172;EC-ABC;10:00;1234,5;10:12;11:27;11:35;1235,9;0;28,0\r\n";
    const l = leerCsv(csv, HOY);
    expect(!l.ok && l.errores[0]).toMatchObject({ linea: 2, columna: "aterrizajes" });
  });
});

describe("totales", () => {
  it("suman los aterrizajes y los vuelos sin dato no suman", () => {
    const registros: Registro[] = [vuelo, { ...vuelo, id: "v2", aterrizajes: 2 }, antiguo];
    expect(totales(registros, marzo).aterrizajes).toBe(5);
  });
});

describe("migración a la v2", () => {
  it("los vuelos de una base v1 se conservan sin aterrizajes", async () => {
    const nombre = "test-migracion-v2";
    const v1 = new Dexie(nombre);
    v1.version(1).stores({ registros: "id, fecha, matricula", aviones: "matricula", meta: "clave" });
    await v1.open();
    await v1.table("registros").add(antiguo);
    v1.close();

    const db = new BitacoraDB(nombre);
    await db.open();
    expect(db.verno).toBe(2);
    const guardado = (await db.registros.get("v0")) as Vuelo;
    expect(guardado.horaFin).toBe("11:35");
    expect(guardado.aterrizajes).toBeUndefined();
    db.close();
  });
});
