import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { BitacoraDB } from "../../src/data/db";
import {
  anadirAvion,
  borrarAvion,
  campoBase,
  guardarCampoBase,
  guardarRegistro,
  listarAviones,
  reemplazarAvion,
  restaurarCopia,
  ultimoAvion,
} from "../../src/data/repositorio";
import {
  MAX_CUENTAHORAS_DEC,
  MAX_LITROS_DEC,
  parsearConTope,
} from "../../src/domain/cuentahoras";
import { crearCopia, validarCopia } from "../../src/domain/copia";
import {
  formularioDesdeRegistro,
  validarFormulario,
} from "../../src/domain/formulario";
import type { Vuelo } from "../../src/domain/tipos";

const HOY = "2026-12-17";
const vuelo: Vuelo = {
  id: "v1",
  tipo: "vuelo",
  fecha: "2026-03-14",
  avion: "Cessna 172",
  matricula: "EC-ABC",
  horaInicio: "10:00",
  horaDespegue: "10:10",
  horaAterrizaje: "11:20",
  horaFin: "11:30",
  cuentahorasInicio: 100,
  cuentahorasFin: 101.4,
  consumidoL: 20,
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
};

describe("topes numéricos", () => {
  it("acepta justo el tope y rechaza lo que lo pasa", () => {
    expect(parsearConTope("999999,9", MAX_CUENTAHORAS_DEC)).toBe(
      MAX_CUENTAHORAS_DEC,
    );
    expect(parsearConTope("1000000", MAX_CUENTAHORAS_DEC)).toBeNull();
    expect(parsearConTope("9999,9", MAX_LITROS_DEC)).toBe(MAX_LITROS_DEC);
    expect(parsearConTope("10000", MAX_LITROS_DEC)).toBeNull();
    expect(
      parsearConTope("99999999999999999999", MAX_CUENTAHORAS_DEC),
    ).toBeNull();
  });

  it("el formulario marca error en cuentahoras y litros enormes", () => {
    const f = {
      ...formularioDesdeRegistro(vuelo),
      cuentahorasFin: "99999999999999999999",
      consumidoL: "10000",
    };
    const { errores } = validarFormulario(f, HOY);
    expect(errores.cuentahorasFin).toBeDefined();
    expect(errores.consumidoL).toBeDefined();
  });
});

describe("restaurar JSON normaliza los datos", () => {
  it("horas, matrícula y fecha quedan como las guarda la app", () => {
    const sucio = {
      ...vuelo,
      matricula: " ec-abc ",
      fecha: " 2026-03-14",
      horaInicio: "9:00",
      horaDespegue: "9:10",
      horaAterrizaje: "10:20",
      horaFin: "10:30",
    };
    const r = validarCopia(
      {
        app: "bitacora",
        version: 1,
        exportadoEn: "",
        aviones: [{ avion: " Cessna 172 ", matricula: "ec-abc" }],
        registros: [sucio],
      },
      HOY,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const reg = r.copia.registros[0] as Vuelo;
    expect(reg).toMatchObject({
      matricula: "EC-ABC",
      fecha: "2026-03-14",
      horaInicio: "09:00",
      horaDespegue: "09:10",
      horaAterrizaje: "10:20",
      horaFin: "10:30",
    });
    expect(r.copia.aviones).toEqual([
      { avion: "Cessna 172", matricula: "EC-ABC" },
    ]);
  });

  it("una hora inválida sigue rechazándose", () => {
    const r = validarCopia(
      {
        app: "bitacora",
        version: 1,
        exportadoEn: "",
        aviones: [],
        registros: [{ ...vuelo, horaInicio: "25:00" }],
      },
      HOY,
    );
    expect(r.ok).toBe(false);
  });
});

describe("editar un registro no reescribe el catálogo", () => {
  let n = 0;
  let db: BitacoraDB;
  beforeEach(() => {
    db = new BitacoraDB(`seg-${n++}`);
  });

  it("no resucita un avión borrado ni vuelve a un modelo renombrado", async () => {
    await guardarRegistro(db, vuelo); // alta
    await reemplazarAvion(db, "EC-ABC", {
      avion: "Cessna 172 Skyhawk",
      matricula: "EC-ABC",
    });
    await guardarRegistro(db, { ...vuelo, consumidoL: 21 }, vuelo); // edición
    expect((await listarAviones(db)).map((a) => a.avion)).toEqual([
      "Cessna 172 Skyhawk",
    ]);

    await borrarAvion(db, "EC-ABC");
    await guardarRegistro(db, { ...vuelo, consumidoL: 22 }, vuelo);
    expect(await listarAviones(db)).toEqual([]);
  });

  it("no cambia el último avión usado al editar", async () => {
    await guardarRegistro(db, vuelo);
    await guardarRegistro(db, {
      ...vuelo,
      id: "v2",
      avion: "Piper",
      matricula: "EC-XYZ",
    }); // alta de otro
    await guardarRegistro(db, { ...vuelo, consumidoL: 25 }, vuelo); // editar el primero
    expect((await ultimoAvion(db))?.matricula).toBe("EC-XYZ");
  });

  it("si al editar se cambia a una matrícula nueva, se añade al catálogo sin pisar una existente", async () => {
    await guardarRegistro(db, vuelo);
    await anadirAvion(db, {
      avion: "Modelo del catálogo",
      matricula: "EC-OLD",
    });
    await guardarRegistro(
      db,
      { ...vuelo, matricula: "EC-NEW", avion: "Piper" },
      vuelo,
    );
    await guardarRegistro(
      db,
      { ...vuelo, matricula: "EC-OLD", avion: "Otro nombre" },
      vuelo,
    );
    const aviones = await listarAviones(db);
    expect(aviones.find((a) => a.matricula === "EC-NEW")?.avion).toBe("Piper");
    expect(aviones.find((a) => a.matricula === "EC-OLD")?.avion).toBe(
      "Modelo del catálogo",
    );
  });
});

describe("la copia JSON incluye el campo base", () => {
  let n = 0;
  let db: BitacoraDB;
  beforeEach(() => {
    db = new BitacoraDB(`cb-${n++}`);
  });
  const conBase = (campoBase: unknown) => ({
    app: "bitacora",
    version: 1,
    exportadoEn: "",
    aviones: [],
    registros: [],
    campoBase,
  });

  it("crearCopia lo lleva si existe y no añade la clave si no", () => {
    expect(crearCopia([], [], "x", "LECU").campoBase).toBe("LECU");
    expect("campoBase" in crearCopia([], [], "x")).toBe(false);
  });

  it("una copia antigua sin campo base sigue siendo válida", () => {
    const r = validarCopia({ app: "bitacora", version: 1, exportadoEn: "", aviones: [], registros: [] }, HOY);
    expect(r.ok).toBe(true);
  });

  it("se normaliza al validar y se rechaza si no es texto o es demasiado largo", () => {
    const ok = validarCopia(conBase(" lecu "), HOY);
    expect(ok.ok && ok.copia.campoBase).toBe("LECU");
    expect(validarCopia(conBase(5), HOY).ok).toBe(false);
    expect(validarCopia(conBase("X".repeat(41)), HOY).ok).toBe(false);
  });

  it("restaurar lo adopta si no hay uno propio, y nunca pisa el existente", async () => {
    const copia = { app: "bitacora" as const, version: 1, exportadoEn: "", aviones: [], registros: [], campoBase: "LECU" };
    expect((await restaurarCopia(db, copia)).campoBaseAdoptado).toBe(true);
    expect(await campoBase(db)).toBe("LECU");

    await guardarCampoBase(db, "LEVS");
    expect((await restaurarCopia(db, { ...copia, campoBase: "LEZL" })).campoBaseAdoptado).toBe(false);
    expect(await campoBase(db)).toBe("LEVS");
  });
});
