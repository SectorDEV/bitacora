import { describe, expect, it } from "vitest";
import { filtrarParaExportar, rangoValido } from "../../src/domain/exportacion";
import type { Vuelo } from "../../src/domain/tipos";

const base: Vuelo = {
  id: "", tipo: "vuelo", fecha: "", avion: "Cessna 172", matricula: "EC-ABC",
  horaInicio: "10:00", horaDespegue: "10:12", horaAterrizaje: "11:27", horaFin: "11:35",
  cuentahorasInicio: 1234.5, cuentahorasFin: 1235.9, consumidoL: 28,
  creadoEn: "2026-03-14T12:00:00Z", actualizadoEn: "2026-03-14T12:00:00Z",
};
const r = (id: string, fecha: string, matricula = "EC-ABC"): Vuelo => ({ ...base, id, fecha, matricula });
const todos = [r("1", "2026-03-01"), r("2", "2026-03-14"), r("3", "2026-03-31", "EC-XYZ"), r("4", "2026-04-02")];
const ids = (op: Parameters<typeof filtrarParaExportar>[1]) => filtrarParaExportar(todos, op).map((x) => x.id);
const libre = { desde: "", hasta: "", matricula: "" };

describe("filtrarParaExportar", () => {
  it("sin opciones exporta todo", () => expect(ids(libre)).toEqual(["1", "2", "3", "4"]));
  it("las dos fechas son inclusivas", () =>
    expect(ids({ ...libre, desde: "2026-03-14", hasta: "2026-03-31" })).toEqual(["2", "3"]));
  it("solo desde o solo hasta", () => {
    expect(ids({ ...libre, desde: "2026-03-31" })).toEqual(["3", "4"]);
    expect(ids({ ...libre, hasta: "2026-03-01" })).toEqual(["1"]);
  });
  it("por avión", () => expect(ids({ ...libre, matricula: "EC-XYZ" })).toEqual(["3"]));
  it("avión y fechas se combinan", () =>
    expect(ids({ desde: "2026-03-10", hasta: "2026-03-31", matricula: "EC-ABC" })).toEqual(["2"]));
  it("sin coincidencias devuelve vacío", () =>
    expect(ids({ desde: "2027-01-01", hasta: "", matricula: "" })).toEqual([]));
});

describe("rangoValido", () => {
  it("acepta extremos vacíos, iguales o ordenados", () => {
    expect(rangoValido(libre)).toBe(true);
    expect(rangoValido({ desde: "2026-03-01", hasta: "" })).toBe(true);
    expect(rangoValido({ desde: "2026-03-01", hasta: "2026-03-01" })).toBe(true);
  });
  it("rechaza desde posterior a hasta", () =>
    expect(rangoValido({ desde: "2026-03-02", hasta: "2026-03-01" })).toBe(false));
});
