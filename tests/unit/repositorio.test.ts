import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { BitacoraDB } from "../../src/data/db";
import {
  borrarRegistro,
  guardarRegistro,
  listarAviones,
  listarRegistros,
  obtenerRegistro,
  ultimoAvion,
  ultimoRegistro,
} from "../../src/data/repositorio";
import type { Mantenimiento, Vuelo } from "../../src/domain/tipos";

const base = {
  avion: "Cessna 172",
  matricula: "EC-ABC",
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
};
const vuelo = (id: string, fecha: string, inicio: string, fin: number, extra: Partial<Vuelo> = {}): Vuelo => ({
  ...base,
  id,
  tipo: "vuelo",
  fecha,
  horaInicio: inicio,
  horaDespegue: inicio,
  horaAterrizaje: "23:00",
  horaFin: "23:30",
  cuentahorasInicio: fin - 1,
  cuentahorasFin: fin,
  consumidoL: 10,
  ...extra,
});

let n = 0;
let db: BitacoraDB;
beforeEach(() => {
  db = new BitacoraDB(`test-${n++}`); // una base nueva por test
});

describe("esquema v1", () => {
  it("la versión de IndexedDB es 1 y tiene los tres almacenes", async () => {
    await db.open();
    expect(db.verno).toBe(1);
    expect(db.tables.map((t) => t.name).sort()).toEqual(["aviones", "meta", "registros"]);
  });
});

describe("guardarRegistro", () => {
  it("guarda el registro, añade el avión al catálogo y lo recuerda (CA-11, CA-17)", async () => {
    await guardarRegistro(db, vuelo("1", "2026-03-14", "10:00", 1235.9));
    expect(await db.registros.count()).toBe(1);
    expect(await listarAviones(db)).toEqual([{ matricula: "EC-ABC", avion: "Cessna 172" }]);
    expect(await ultimoAvion(db)).toEqual({ matricula: "EC-ABC", avion: "Cessna 172" });
  });
  it("conserva los valores legibles (1235.9, \"10:00\")", async () => {
    await guardarRegistro(db, vuelo("1", "2026-03-14", "10:00", 1235.9));
    const r = await db.registros.get("1");
    expect(r).toMatchObject({ horaInicio: "10:00", cuentahorasFin: 1235.9 });
  });
  it("no duplica el catálogo y el último avión es el último guardado", async () => {
    await guardarRegistro(db, vuelo("1", "2026-03-14", "10:00", 10));
    await guardarRegistro(db, vuelo("2", "2026-03-15", "10:00", 11, { avion: "Piper PA-28", matricula: "EC-XYZ" }));
    await guardarRegistro(db, vuelo("3", "2026-03-16", "10:00", 12, { matricula: "EC-ABC" }));
    expect((await listarAviones(db)).map((a) => a.matricula)).toEqual(["EC-ABC", "EC-XYZ"]);
    expect((await ultimoAvion(db))?.matricula).toBe("EC-ABC");
  });
  it("los datos sobreviven a cerrar y reabrir (CA-11)", async () => {
    await guardarRegistro(db, vuelo("1", "2026-03-14", "10:00", 10));
    const nombre = db.name;
    db.close();
    const reabierta = new BitacoraDB(nombre);
    expect(await reabierta.registros.count()).toBe(1);
    expect((await listarAviones(reabierta)).length).toBe(1);
    reabierta.close();
  });
});

describe("ultimoRegistro (propuesta de cuentahoras de inicio)", () => {
  it("sin registros: undefined", async () => {
    expect(await ultimoRegistro(db, "EC-ABC")).toBeUndefined();
  });
  it("el más reciente por fecha y hora de inicio, de esa matrícula", async () => {
    await guardarRegistro(db, vuelo("viejo", "2026-03-14", "10:00", 100));
    await guardarRegistro(db, vuelo("tarde", "2026-03-15", "15:00", 102));
    await guardarRegistro(db, vuelo("temprano", "2026-03-15", "08:00", 101));
    await guardarRegistro(db, vuelo("otro", "2026-04-01", "08:00", 999, { matricula: "EC-XYZ" }));
    expect((await ultimoRegistro(db, "EC-ABC"))?.id).toBe("tarde");
    expect((await ultimoRegistro(db, "EC-XYZ"))?.cuentahorasFin).toBe(999);
  });
  it("incluye los mantenimientos: el cuentahoras avanza con ellos", async () => {
    await guardarRegistro(db, vuelo("v", "2026-03-14", "10:00", 100));
    const m: Mantenimiento = {
      ...base, id: "m", tipo: "mantenimiento", fecha: "2026-03-20", horaInicio: "09:00", horaFin: "09:25",
      cuentahorasInicio: 100, cuentahorasFin: 100.4, consumidoL: 6,
    };
    await guardarRegistro(db, m);
    const ultimo = await ultimoRegistro(db, "EC-ABC");
    expect(ultimo?.id).toBe("m");
    expect(ultimo?.cuentahorasFin).toBe(100.4);
  });
  it("si el vuelo es posterior al mantenimiento, manda el vuelo", async () => {
    const m: Mantenimiento = {
      ...base, id: "m", tipo: "mantenimiento", fecha: "2026-03-10", horaInicio: "09:00", horaFin: "09:25",
      cuentahorasInicio: 99, cuentahorasFin: 99.4, consumidoL: 6,
    };
    await guardarRegistro(db, m);
    await guardarRegistro(db, vuelo("v", "2026-03-14", "10:00", 100));
    expect((await ultimoRegistro(db, "EC-ABC"))?.id).toBe("v");
  });
});

describe("listar, editar y borrar", () => {
  it("listarRegistros devuelve todo y obtenerRegistro uno por id", async () => {
    await guardarRegistro(db, vuelo("1", "2026-03-14", "10:00", 10));
    await guardarRegistro(db, vuelo("2", "2026-03-15", "10:00", 11));
    expect((await listarRegistros(db)).map((r) => r.id).sort()).toEqual(["1", "2"]);
    expect((await obtenerRegistro(db, "2"))?.fecha).toBe("2026-03-15");
    expect(await obtenerRegistro(db, "no-existe")).toBeUndefined();
  });
  it("editar (guardar con el mismo id) no duplica el registro", async () => {
    await guardarRegistro(db, vuelo("1", "2026-03-14", "10:00", 10));
    await guardarRegistro(db, vuelo("1", "2026-03-14", "10:00", 10, { consumidoL: 99 }));
    expect(await db.registros.count()).toBe(1);
    expect((await obtenerRegistro(db, "1"))?.consumidoL).toBe(99);
  });
  it("borrar quita el registro pero no el avión del catálogo (CA-17)", async () => {
    await guardarRegistro(db, vuelo("1", "2026-03-14", "10:00", 10));
    await borrarRegistro(db, "1");
    expect(await listarRegistros(db)).toEqual([]);
    expect(await listarAviones(db)).toHaveLength(1);
  });
});
