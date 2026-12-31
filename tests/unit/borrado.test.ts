import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { BitacoraDB } from "../../src/data/db";
import { borrarTodosLosRegistros, guardarRegistro, leerTodo, listarAviones, listarRegistros } from "../../src/data/repositorio";
import { confirmaBorradoTotal } from "../../src/domain/borrado";
import { crearCopia, validarCopia } from "../../src/domain/copia";
import type { Mantenimiento, Vuelo } from "../../src/domain/tipos";

const base = {
  avion: "Cessna 172",
  matricula: "EC-ABC",
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
};
const vuelo: Vuelo = {
  ...base, id: "v1", tipo: "vuelo", fecha: "2026-03-14",
  horaInicio: "10:00", horaDespegue: "10:12", horaAterrizaje: "11:27", horaFin: "11:35",
  cuentahorasInicio: 1234.5, cuentahorasFin: 1235.9, consumidoL: 28, aterrizajes: 2,
};
const mantenimiento: Mantenimiento = {
  ...base, id: "m1", tipo: "mantenimiento", fecha: "2026-03-20",
  horaInicio: "09:00", horaFin: "09:25", cuentahorasInicio: 1235.9, cuentahorasFin: 1236.3, consumidoL: 6,
};

describe("confirmaBorradoTotal", () => {
  it.each(["BORRAR", "borrar", "  Borrar  "])("acepta %j", (t) => expect(confirmaBorradoTotal(t)).toBe(true));
  it.each(["", "borra", "BORRAR TODO", "si", "B O R R A R"])("rechaza %j", (t) => expect(confirmaBorradoTotal(t)).toBe(false));
});

let n = 0;
let db: BitacoraDB;
beforeEach(() => {
  db = new BitacoraDB(`test-borrado-${n++}`);
});

describe("borrarTodosLosRegistros", () => {
  it("borra vuelos y mantenimientos, devuelve cuántos y conserva el catálogo", async () => {
    await guardarRegistro(db, vuelo);
    await guardarRegistro(db, mantenimiento);
    expect(await borrarTodosLosRegistros(db)).toBe(2);
    expect(await listarRegistros(db)).toEqual([]);
    expect(await listarAviones(db)).toEqual([{ matricula: "EC-ABC", avion: "Cessna 172" }]);
  });
  it("con la base vacía devuelve 0", async () => {
    await db.open();
    expect(await borrarTodosLosRegistros(db)).toBe(0);
  });
  it("una copia hecha antes de borrar se restaura con los registros idénticos", async () => {
    await guardarRegistro(db, vuelo);
    await guardarRegistro(db, mantenimiento);
    const { registros, aviones } = await leerTodo(db);
    const copia = crearCopia(registros, aviones, "x");
    await borrarTodosLosRegistros(db);
    const r = validarCopia(JSON.parse(JSON.stringify(copia)), "2026-12-31");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.copia.registros).toEqual(registros);
  });
});
