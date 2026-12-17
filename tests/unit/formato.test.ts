import { describe, expect, it } from "vitest";
import { textoConsumo, textoCuentahoras, textoDuracion } from "../../src/domain/formato";

describe("formato mostrado", () => {
  it("duración: h:mm y — si no hay valor", () => {
    expect(textoDuracion(95)).toBe("1:35");
    expect(textoDuracion(null)).toBe("—");
  });
  it("cuentahoras con equivalente", () => {
    expect(textoCuentahoras(14)).toBe("1,4 h (1:24)");
    expect(textoCuentahoras(0)).toBe("0,0 h (0:00)");
    expect(textoCuentahoras(18)).toBe("1,8 h (1:48)");
  });
  it("consumo con coma y 1 decimal", () => {
    expect(textoConsumo(17.7)).toBe("17,7 L/h");
    expect(textoConsumo(17)).toBe("17,0 L/h");
    expect(textoConsumo(0)).toBe("0,0 L/h");
    expect(textoConsumo(null)).toBe("—");
  });
});
