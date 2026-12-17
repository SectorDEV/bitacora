import { describe, expect, it } from "vitest";
import { validar } from "../../src/domain/validacion";
import type { Mantenimiento, Vuelo } from "../../src/domain/tipos";

const comun = {
  id: "x",
  fecha: "2026-03-14",
  avion: "Cessna 172",
  matricula: "EC-ABC",
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
};
const vuelo: Vuelo = {
  ...comun,
  tipo: "vuelo",
  horaInicio: "10:00",
  horaDespegue: "10:12",
  horaAterrizaje: "11:27",
  horaFin: "11:35",
  cuentahorasInicio: 1234.5,
  cuentahorasFin: 1235.9,
  repostadoL: 40,
  consumidoL: 28,
};
const mant: Mantenimiento = {
  ...comun,
  tipo: "mantenimiento",
  horaInicio: "09:00",
  horaFin: "09:25",
  cuentahorasInicio: 1235.9,
  cuentahorasFin: 1236.3,
  consumidoL: 6,
};
const codigos = (r: Vuelo | Mantenimiento) => validar(r).map((e) => e.codigo);

describe("registros correctos", () => {
  it("los ejemplos 1 y 2 no tienen errores", () => {
    expect(validar(vuelo)).toEqual([]);
    expect(validar(mant)).toEqual([]);
  });
  it("E3 admite inicio = despegue y aterrizaje = fin", () => {
    expect(codigos({ ...vuelo, horaDespegue: "10:00", horaFin: "11:27" })).toEqual([]);
  });
});

describe("E3: orden de horas del vuelo", () => {
  it("CA-04: fin anterior al inicio", () => {
    expect(codigos({ ...vuelo, horaFin: "09:30" })).toEqual(["E3"]);
  });
  it("cruce de medianoche (23:30 → 00:10) se rechaza", () => {
    const r = { ...vuelo, horaInicio: "23:00", horaDespegue: "23:10", horaAterrizaje: "23:50", horaFin: "00:10" };
    expect(validar(r)[0]?.mensaje).toMatch(/medianoche/);
  });
  it("CA-05: aterrizaje igual o anterior al despegue", () => {
    expect(codigos({ ...vuelo, horaAterrizaje: "10:12" })).toEqual(["E3"]);
    expect(codigos({ ...vuelo, horaDespegue: "11:30" })).toEqual(["E3"]);
  });
  it("despegue antes del inicio o aterrizaje después del fin", () => {
    expect(codigos({ ...vuelo, horaDespegue: "09:59" })).toEqual(["E3"]);
    expect(codigos({ ...vuelo, horaAterrizaje: "11:36" })).toEqual(["E3"]);
  });
});

describe("E4: orden de horas del mantenimiento", () => {
  it("fin anterior o igual al inicio", () => {
    expect(codigos({ ...mant, horaFin: "08:59" })).toEqual(["E4"]);
    expect(codigos({ ...mant, horaFin: "09:00" })).toEqual(["E4"]);
  });
});

describe("E6: litros negativos", () => {
  it("consumo negativo", () => {
    expect(validar({ ...mant, consumidoL: -1 })).toMatchObject([{ codigo: "E6", campo: "consumidoL" }]);
  });
  it("repostado negativo en un vuelo", () => {
    expect(validar({ ...vuelo, repostadoL: -0.1 })).toMatchObject([{ codigo: "E6", campo: "repostadoL" }]);
  });
  it("0 litros es válido", () => {
    expect(validar({ ...mant, consumidoL: 0 })).toEqual([]);
  });
});

describe("horas no válidas", () => {
  it("no se comparan (son un E2 de la iteración 3)", () => {
    expect(codigos({ ...mant, horaFin: "" })).toEqual([]);
  });
});
