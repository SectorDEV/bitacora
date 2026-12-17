import { describe, expect, it } from "vitest";
import { formatearDuracion, horaAMinutos } from "../../src/domain/tiempo";

describe("horaAMinutos", () => {
  it("convierte HH:mm y H:mm", () => {
    expect(horaAMinutos("10:00")).toBe(600);
    expect(horaAMinutos("9:05")).toBe(545);
    expect(horaAMinutos("00:00")).toBe(0);
    expect(horaAMinutos("23:59")).toBe(1439);
  });
  it("rechaza horas no válidas", () => {
    for (const x of ["24:00", "10:60", "1000", "10:5", "", "ab:cd"]) {
      expect(horaAMinutos(x)).toBeNull();
    }
  });
});

describe("formatearDuracion", () => {
  it("usa h:mm con minutos de dos cifras", () => {
    expect(formatearDuracion(95)).toBe("1:35");
    expect(formatearDuracion(25)).toBe("0:25");
    expect(formatearDuracion(0)).toBe("0:00");
    expect(formatearDuracion(5)).toBe("0:05");
  });
  it("CA-13: 0:40 + 0:50 = 1:30, no 0:90", () => {
    const suma = horaAMinutos("0:40")! + horaAMinutos("0:50")!;
    expect(formatearDuracion(suma)).toBe("1:30");
  });
  it("admite duraciones largas (totales) y negativas", () => {
    expect(formatearDuracion(600)).toBe("10:00");
    expect(formatearDuracion(1500)).toBe("25:00");
    expect(formatearDuracion(-30)).toBe("-0:30");
  });
});
