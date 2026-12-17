import { describe, expect, it } from "vitest";
import { anioMesDe, desplazarMes, textoMes } from "../../src/domain/periodos";

describe("anioMesDe", () => {
  it("lee el año y el mes de una fecha", () => {
    expect(anioMesDe("2026-03-14")).toEqual({ anio: 2026, mes: 3 });
  });
});

describe("desplazarMes", () => {
  it("avanza y retrocede dentro del año", () => {
    expect(desplazarMes({ anio: 2026, mes: 3 }, 1)).toEqual({ anio: 2026, mes: 4 });
    expect(desplazarMes({ anio: 2026, mes: 3 }, -1)).toEqual({ anio: 2026, mes: 2 });
  });
  it("salta de año al pasar de diciembre a enero y al revés", () => {
    expect(desplazarMes({ anio: 2026, mes: 12 }, 1)).toEqual({ anio: 2027, mes: 1 });
    expect(desplazarMes({ anio: 2026, mes: 1 }, -1)).toEqual({ anio: 2025, mes: 12 });
  });
  it("varios meses a la vez", () => {
    expect(desplazarMes({ anio: 2026, mes: 12 }, -9)).toEqual({ anio: 2026, mes: 3 });
    expect(desplazarMes({ anio: 2026, mes: 3 }, 24)).toEqual({ anio: 2028, mes: 3 });
  });
});

describe("textoMes", () => {
  it("en español", () => {
    expect(textoMes({ anio: 2026, mes: 3 })).toBe("marzo de 2026");
    expect(textoMes({ anio: 2026, mes: 12 })).toBe("diciembre de 2026");
  });
});
