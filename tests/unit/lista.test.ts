import { describe, expect, it } from "vitest";
import { filaLista, filtrarPorTipo, ordenarRecientes, textoDetalle } from "../../src/domain/lista";
import { textoFecha } from "../../src/domain/formato";
import type { Mantenimiento, Vuelo } from "../../src/domain/tipos";

const comun = {
  avion: "Cessna 172",
  matricula: "EC-ABC",
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
};
// Ejemplo 1 y 2 del SPEC
const ej1: Vuelo = {
  ...comun, id: "1", tipo: "vuelo", fecha: "2026-03-14",
  horaInicio: "10:00", horaDespegue: "10:12", horaAterrizaje: "11:27", horaFin: "11:35",
  cuentahorasInicio: 1234.5, cuentahorasFin: 1235.9, repostadoL: 40, consumidoL: 28,
};
const ej2: Mantenimiento = {
  ...comun, id: "2", tipo: "mantenimiento", fecha: "2026-03-20",
  horaInicio: "09:00", horaFin: "09:25", cuentahorasInicio: 1235.9, cuentahorasFin: 1236.3, consumidoL: 6,
};

describe("ordenarRecientes", () => {
  it("de más reciente a más antiguo, sin modificar la entrada", () => {
    const entrada = [ej1, ej2];
    expect(ordenarRecientes(entrada).map((r) => r.id)).toEqual(["2", "1"]);
    expect(entrada.map((r) => r.id)).toEqual(["1", "2"]);
  });
  it("el mismo día se ordena por hora de inicio, la más tarde primero", () => {
    const manana: Vuelo = { ...ej1, id: "m", horaInicio: "08:00" };
    const tarde: Vuelo = { ...ej1, id: "t", horaInicio: "15:30" };
    expect(ordenarRecientes([manana, tarde, ej1]).map((r) => r.id)).toEqual(["t", "1", "m"]);
  });
  it("lista vacía", () => {
    expect(ordenarRecientes([])).toEqual([]);
  });
});

describe("filaLista", () => {
  it("ejemplo 1: fecha, vuelo, bloque y consumo horario", () => {
    expect(filaLista(ej1)).toMatchObject({
      id: "1", tipo: "vuelo", fecha: "14/03/2026", matricula: "EC-ABC",
      vuelo: "1:15", bloque: "1:35", consumo: "17,7 L/h", detalle: "",
    });
  });
  it("ficha completa de un vuelo: todos los datos registrados", () => {
    expect(filaLista({ ...ej1, aterrizajes: 2, observaciones: "Viento cruzado" })).toEqual({
      id: "1", tipo: "vuelo", fecha: "14/03/2026", matricula: "EC-ABC", avion: "Cessna 172",
      vuelo: "1:15", bloque: "1:35", consumo: "17,7 L/h", detalle: "",
      horaInicio: "10:00", horaDespegue: "10:12", horaAterrizaje: "11:27", horaFin: "11:35",
      cuentahoras: "1234,5 → 1235,9", cuentahorasDif: "1,4 h (1:24)",
      aterrizajes: "2", repostado: "40,0 L", consumido: "28,0 L", observaciones: "Viento cruzado",
    });
  });
  it("un vuelo sin aterrizajes (anterior a la v2) muestra —", () => {
    expect(filaLista(ej1).aterrizajes).toBe("—");
  });
  it("el mantenimiento no tiene despegue, aterrizaje, aterrizajes ni repostado", () => {
    expect(filaLista(ej2)).toMatchObject({
      horaDespegue: "", horaAterrizaje: "", aterrizajes: "", repostado: "", consumido: "6,0 L", observaciones: "",
    });
  });
  it("ejemplo 2: el mantenimiento no tiene tiempo de vuelo (—)", () => {
    expect(filaLista(ej2)).toMatchObject({ tipo: "mantenimiento", vuelo: "—", bloque: "0:25", consumo: "14,4 L/h" });
  });
  it("bloque 0: consumo —", () => {
    expect(filaLista({ ...ej1, horaFin: ej1.horaInicio }).consumo).toBe("—");
  });
});

describe("textoFecha", () => {
  it("AAAA-MM-DD -> dd/mm/aaaa", () => {
    expect(textoFecha("2026-03-04")).toBe("04/03/2026");
  });
});

describe("CA-23: ruta y tipo de vuelo en la lista", () => {
  it("LECU → LEVS y el tipo de vuelo", () => {
    const v: Vuelo = { ...ej1, aerodromoSalida: "LECU", aerodromoLlegada: "LEVS", tipoVuelo: "travesía" };
    expect(textoDetalle(v)).toBe("LECU → LEVS · travesía");
    expect(filaLista(v).detalle).toBe("LECU → LEVS · travesía");
  });
  it("solo la ruta, solo el tipo o ninguno", () => {
    expect(textoDetalle({ ...ej1, aerodromoSalida: "LECU", aerodromoLlegada: "LEVS" })).toBe("LECU → LEVS");
    expect(textoDetalle({ ...ej1, tipoVuelo: "local" })).toBe("local");
    expect(textoDetalle(ej1)).toBe("");
  });
  it("si falta un aeródromo se muestra —", () => {
    expect(textoDetalle({ ...ej1, aerodromoSalida: "LECU" })).toBe("LECU → —");
    expect(textoDetalle({ ...ej1, aerodromoLlegada: "LEVS" })).toBe("— → LEVS");
  });
  it("un mantenimiento no tiene ruta", () => {
    expect(textoDetalle(ej2)).toBe("");
  });
});

describe("filtrarPorTipo", () => {
  const travesia: Vuelo = { ...ej1, id: "t", tipoVuelo: "travesía" };
  const local: Vuelo = { ...ej1, id: "l", tipoVuelo: "local" };
  const todos = [ej1, ej2, travesia, local];
  const ids = (f: Parameters<typeof filtrarPorTipo>[1]) => filtrarPorTipo(todos, f).map((r) => r.id);

  it("sin filtro devuelve todo", () => expect(ids("")).toEqual(["1", "2", "t", "l"]));
  it("un tipo de vuelo deja solo esos vuelos", () => {
    expect(ids("travesía")).toEqual(["t"]);
    expect(ids("local")).toEqual(["l"]);
    expect(ids("instrucción")).toEqual([]);
  });
  it("sin tipo deja los vuelos sin tipo y no los mantenimientos", () => expect(ids("sin-tipo")).toEqual(["1"]));
  it("mantenimiento deja solo mantenimientos", () => expect(ids("mantenimiento")).toEqual(["2"]));
});
