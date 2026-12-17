import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { BitacoraDB } from "../../src/data/db";
import { campoBase, guardarCampoBase } from "../../src/data/repositorio";
import { normalizarCampoBase } from "../../src/domain/catalogo";
import { cambiarHora, cuentahorasFinSugerido, formularioNuevo, formularioVacio } from "../../src/domain/formulario";

const HOY = "2026-12-17";
const vacio = formularioVacio(HOY);

describe("cambiarHora: copia la hora a las siguientes", () => {
  it("encendido se copia a despegue, aterrizaje y apagado", () => {
    const f = cambiarHora(vacio, "horaInicio", "10:00");
    expect([f.horaInicio, f.horaDespegue, f.horaAterrizaje, f.horaFin]).toEqual(["10:00", "10:00", "10:00", "10:00"]);
  });

  it("despegue se copia a aterrizaje y apagado, pero no al encendido", () => {
    let f = cambiarHora(vacio, "horaInicio", "10:00");
    f = cambiarHora(f, "horaDespegue", "10:12");
    expect([f.horaInicio, f.horaDespegue, f.horaAterrizaje, f.horaFin]).toEqual(["10:00", "10:12", "10:12", "10:12"]);
  });

  it("aterrizaje se copia solo al apagado", () => {
    let f = cambiarHora(vacio, "horaInicio", "10:00");
    f = cambiarHora(f, "horaAterrizaje", "11:27");
    expect([f.horaInicio, f.horaDespegue, f.horaAterrizaje, f.horaFin]).toEqual(["10:00", "10:00", "11:27", "11:27"]);
  });

  it("la secuencia completa del SPEC deja las cuatro horas bien", () => {
    let f = cambiarHora(vacio, "horaInicio", "10:00");
    f = cambiarHora(f, "horaDespegue", "10:12");
    f = cambiarHora(f, "horaAterrizaje", "11:27");
    f = cambiarHora(f, "horaFin", "11:35");
    expect([f.horaInicio, f.horaDespegue, f.horaAterrizaje, f.horaFin]).toEqual(["10:00", "10:12", "11:27", "11:35"]);
  });

  it("no pisa lo que el usuario ya ajustó a mano", () => {
    let f = { ...vacio, horaInicio: "10:00", horaDespegue: "10:10", horaAterrizaje: "10:00", horaFin: "11:35" };
    f = cambiarHora(f, "horaInicio", "09:50");
    expect(f.horaDespegue).toBe("10:10"); // distinto del encendido anterior: se respeta
    expect(f.horaAterrizaje).toBe("09:50"); // seguía igual que el encendido: se copia
    expect(f.horaFin).toBe("11:35");
  });

  it("al borrar la hora (campo vacío) se vacían las que la seguían", () => {
    let f = cambiarHora(vacio, "horaInicio", "10:00");
    f = cambiarHora(f, "horaInicio", "");
    expect([f.horaDespegue, f.horaAterrizaje, f.horaFin]).toEqual(["", "", ""]);
  });
});

describe("cuentahorasFinSugerido: inicial + bloque (0,1 h = 6 min)", () => {
  const con = (o: Partial<typeof vacio>) => ({ ...vacio, ...o });
  it("ejemplo 1: 1234,5 + 1:35 de bloque = 1236,1", () => {
    expect(cuentahorasFinSugerido(con({ horaInicio: "10:00", horaFin: "11:35", cuentahorasInicio: "1234,5" }))).toBe("1236,1");
  });
  it("6 minutos son exactamente 0,1 h", () => {
    expect(cuentahorasFinSugerido(con({ horaInicio: "10:00", horaFin: "10:06", cuentahorasInicio: "100" }))).toBe("100,1");
  });
  it("bloque 0: el mismo cuentahoras", () => {
    expect(cuentahorasFinSugerido(con({ horaInicio: "10:00", horaFin: "10:00", cuentahorasInicio: "100,0" }))).toBe("100,0");
  });
  it("redondea a la décima más cercana (8 min -> 0,1; 9 min -> 0,2)", () => {
    expect(cuentahorasFinSugerido(con({ horaInicio: "10:00", horaFin: "10:08", cuentahorasInicio: "0" }))).toBe("0,1");
    expect(cuentahorasFinSugerido(con({ horaInicio: "10:00", horaFin: "10:09", cuentahorasInicio: "0" }))).toBe("0,2");
  });
  it("acepta el punto decimal", () => {
    expect(cuentahorasFinSugerido(con({ horaInicio: "10:00", horaFin: "11:00", cuentahorasInicio: "10.5" }))).toBe("11,5");
  });
  it("null si faltan datos o la hora de apagado es anterior", () => {
    expect(cuentahorasFinSugerido(con({ horaInicio: "10:00", horaFin: "", cuentahorasInicio: "1" }))).toBeNull();
    expect(cuentahorasFinSugerido(con({ horaInicio: "11:00", horaFin: "10:00", cuentahorasInicio: "1" }))).toBeNull();
    expect(cuentahorasFinSugerido(con({ horaInicio: "10:00", horaFin: "11:00", cuentahorasInicio: "" }))).toBeNull();
  });
});

describe("campo base", () => {
  it("formularioNuevo: tipo local y aeródromos = campo base", () => {
    expect(formularioNuevo(HOY, "LECU")).toMatchObject({ tipoVuelo: "local", aerodromoSalida: "LECU", aerodromoLlegada: "LECU" });
    expect(formularioNuevo(HOY)).toMatchObject({ tipoVuelo: "local", aerodromoSalida: "", aerodromoLlegada: "" });
  });
  it("normaliza a mayúsculas y recorta; vacío vale; más de 40 caracteres no", () => {
    expect(normalizarCampoBase("  lecu ")).toEqual({ ok: true, valor: "LECU" });
    expect(normalizarCampoBase("   ")).toEqual({ ok: true, valor: "" });
    expect(normalizarCampoBase("X".repeat(41)).ok).toBe(false);
    expect(normalizarCampoBase("X".repeat(40)).ok).toBe(true);
  });

  let n = 0;
  let db: BitacoraDB;
  beforeEach(() => {
    db = new BitacoraDB(`base-${n++}`);
  });
  it("se guarda, se lee y vaciarlo lo quita", async () => {
    expect(await campoBase(db)).toBe("");
    await guardarCampoBase(db, "LECU");
    expect(await campoBase(db)).toBe("LECU");
    await guardarCampoBase(db, "");
    expect(await campoBase(db)).toBe("");
  });
});
