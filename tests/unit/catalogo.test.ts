import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { BitacoraDB } from "../../src/data/db";
import {
  anadirAvion,
  borrarAvion,
  contarRegistros,
  guardarRegistro,
  listarAviones,
  reemplazarAvion,
  ultimoAvion,
} from "../../src/data/repositorio";
import { normalizarMatricula, validarAvion } from "../../src/domain/catalogo";
import type { Vuelo } from "../../src/domain/tipos";

const catalogo = [
  { avion: "Cessna 172", matricula: "EC-ABC" },
  { avion: "Piper PA-28", matricula: "EC-XYZ" },
];

describe("normalizarMatricula", () => {
  it("sin espacios en los extremos y en mayúsculas", () => {
    expect(normalizarMatricula("  ec-abc ")).toBe("EC-ABC");
  });
});

describe("validarAvion: añadir", () => {
  it("acepta un avión nuevo y lo normaliza", () => {
    expect(
      validarAvion(
        { avion: "  Diamond DA40 ", matricula: " ec-dda " },
        catalogo,
      ),
    ).toEqual({
      ok: true,
      avion: { avion: "Diamond DA40", matricula: "EC-DDA" },
    });
  });
  it("falta el modelo o la matrícula", () => {
    expect(validarAvion({ avion: " ", matricula: "EC-NEW" }, catalogo)).toEqual(
      {
        ok: false,
        errores: { avion: "Falta el modelo." },
      },
    );
    expect(
      validarAvion({ avion: "Cessna", matricula: "  " }, catalogo),
    ).toEqual({
      ok: false,
      errores: { matricula: "Falta la matrícula." },
    });
    expect(validarAvion({ avion: "", matricula: "" }, catalogo)).toMatchObject({
      ok: false,
      errores: { avion: expect.any(String), matricula: expect.any(String) },
    });
  });
  it("no hay dos entradas con la misma matrícula, aunque cambien mayúsculas o espacios", () => {
    for (const m of ["EC-ABC", "ec-abc", " EC-ABC  "]) {
      expect(validarAvion({ avion: "Otro", matricula: m }, catalogo)).toEqual({
        ok: false,
        errores: { matricula: "Ya hay un avión con esa matrícula." },
      });
    }
  });
});

describe("validarAvion: editar", () => {
  it("puede conservar su propia matrícula (cambiar solo el modelo)", () => {
    expect(
      validarAvion(
        { avion: "Cessna 172 SP", matricula: "EC-ABC" },
        catalogo,
        "EC-ABC",
      ),
    ).toEqual({
      ok: true,
      avion: { avion: "Cessna 172 SP", matricula: "EC-ABC" },
    });
  });
  it("puede cambiar a una matrícula libre", () => {
    expect(
      validarAvion(
        { avion: "Cessna 172", matricula: "EC-NEW" },
        catalogo,
        "EC-ABC",
      ).ok,
    ).toBe(true);
  });
  it("no puede coger la matrícula de otra entrada", () => {
    expect(
      validarAvion(
        { avion: "Cessna 172", matricula: "EC-XYZ" },
        catalogo,
        "EC-ABC",
      ),
    ).toEqual({
      ok: false,
      errores: { matricula: "Ya hay un avión con esa matrícula." },
    });
  });
});

const vuelo = (id: string, matricula: string, avion: string): Vuelo => ({
  id,
  tipo: "vuelo",
  fecha: "2026-03-14",
  avion,
  matricula,
  horaInicio: "10:00",
  horaDespegue: "10:12",
  horaAterrizaje: "11:27",
  horaFin: "11:35",
  cuentahorasInicio: 1234.5,
  cuentahorasFin: 1235.9,
  consumidoL: 28,
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
});

let n = 0;
let db: BitacoraDB;
beforeEach(() => {
  db = new BitacoraDB(`catalogo-${n++}`);
});

describe("catálogo en la base", () => {
  it("añadir y listar por matrícula", async () => {
    await anadirAvion(db, { avion: "Piper PA-28", matricula: "EC-XYZ" });
    await anadirAvion(db, { avion: "Cessna 172", matricula: "EC-ABC" });
    expect((await listarAviones(db)).map((a) => a.matricula)).toEqual([
      "EC-ABC",
      "EC-XYZ",
    ]);
  });
  it("la base también impide duplicar una matrícula", async () => {
    await anadirAvion(db, catalogo[0]!);
    await expect(
      anadirAvion(db, { avion: "Otro", matricula: "EC-ABC" }),
    ).rejects.toThrow();
    expect(await db.aviones.count()).toBe(1);
  });
  it("renombrar solo el modelo", async () => {
    await anadirAvion(db, catalogo[0]!);
    await reemplazarAvion(db, "EC-ABC", {
      avion: "Cessna 172 SP",
      matricula: "EC-ABC",
    });
    expect(await listarAviones(db)).toEqual([
      { avion: "Cessna 172 SP", matricula: "EC-ABC" },
    ]);
  });
  it("cambiar la matrícula sustituye la entrada, no la duplica", async () => {
    await anadirAvion(db, catalogo[0]!);
    await reemplazarAvion(db, "EC-ABC", {
      avion: "Cessna 172",
      matricula: "EC-NEW",
    });
    expect(await listarAviones(db)).toEqual([
      { avion: "Cessna 172", matricula: "EC-NEW" },
    ]);
  });
  it("no se puede cambiar a la matrícula de otra entrada", async () => {
    for (const a of catalogo) await anadirAvion(db, a);
    await expect(
      reemplazarAvion(db, "EC-ABC", { avion: "Cessna", matricula: "EC-XYZ" }),
    ).rejects.toThrow();
    expect(await listarAviones(db)).toEqual(catalogo);
  });
  it("el último avión usado sigue a la entrada renombrada", async () => {
    await guardarRegistro(db, vuelo("1", "EC-ABC", "Cessna 172"));
    expect((await ultimoAvion(db))?.matricula).toBe("EC-ABC");
    await reemplazarAvion(db, "EC-ABC", {
      avion: "Cessna 172",
      matricula: "EC-NEW",
    });
    expect(await ultimoAvion(db)).toEqual({
      avion: "Cessna 172",
      matricula: "EC-NEW",
    });
  });
  it("si se borra el último avión usado, simplemente no hay valor por defecto", async () => {
    await guardarRegistro(db, vuelo("1", "EC-ABC", "Cessna 172"));
    await borrarAvion(db, "EC-ABC");
    expect(await ultimoAvion(db)).toBeUndefined();
  });
});

describe("CA-17: borrar o renombrar el catálogo no cambia los registros", () => {
  it("borrar la entrada deja los registros como estaban", async () => {
    await guardarRegistro(db, vuelo("1", "EC-ABC", "Cessna 172"));
    const antes = await db.registros.toArray();
    await borrarAvion(db, "EC-ABC");
    expect(await listarAviones(db)).toEqual([]);
    expect(await db.registros.toArray()).toEqual(antes);
  });
  it("renombrar la entrada (modelo y matrícula) deja los registros como estaban", async () => {
    await guardarRegistro(db, vuelo("1", "EC-ABC", "Cessna 172"));
    const antes = await db.registros.toArray();
    await reemplazarAvion(db, "EC-ABC", {
      avion: "Cessna Skyhawk",
      matricula: "EC-NEW",
    });
    expect(await db.registros.toArray()).toEqual(antes);
    expect(antes[0]).toMatchObject({
      matricula: "EC-ABC",
      avion: "Cessna 172",
    });
  });
  it("borrar una entrada que no existe no falla", async () => {
    await expect(borrarAvion(db, "EC-NADA")).resolves.toBeUndefined();
  });
  it("contarRegistros cuenta los de esa matrícula", async () => {
    await guardarRegistro(db, vuelo("1", "EC-ABC", "Cessna 172"));
    await guardarRegistro(db, vuelo("2", "EC-ABC", "Cessna 172"));
    await guardarRegistro(db, vuelo("3", "EC-XYZ", "Piper PA-28"));
    expect(await contarRegistros(db, "EC-ABC")).toBe(2);
    expect(await contarRegistros(db, "EC-NADA")).toBe(0);
  });
  it("un avión escrito nuevo al guardar entra en el catálogo, y borrarlo no toca el registro", async () => {
    await guardarRegistro(db, vuelo("1", "EC-NEW", "Diamond DA40"));
    expect(await listarAviones(db)).toEqual([
      { avion: "Diamond DA40", matricula: "EC-NEW" },
    ]);
    await borrarAvion(db, "EC-NEW");
    expect(await db.registros.count()).toBe(1);
  });
});
