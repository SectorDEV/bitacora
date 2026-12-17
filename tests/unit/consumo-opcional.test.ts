import { describe, expect, it } from "vitest";
import { consumoLh } from "../../src/domain/calculos";
import { validarCopia } from "../../src/domain/copia";
import { aCsv } from "../../src/domain/csv";
import { construirRegistro, formularioDesdeRegistro, validarFormulario } from "../../src/domain/formulario";
import { filaLista } from "../../src/domain/lista";
import { totales } from "../../src/domain/totales";
import type { Vuelo } from "../../src/domain/tipos";

const HOY = "2026-12-17";
const base: Vuelo = {
  id: "1", tipo: "vuelo", fecha: "2026-03-14", avion: "Cessna 172", matricula: "EC-ABC",
  horaInicio: "10:00", horaDespegue: "10:10", horaAterrizaje: "11:00", horaFin: "11:00", // bloque 1:00
  cuentahorasInicio: 100, cuentahorasFin: 101, consumidoL: 20,
  creadoEn: "2026-03-14T12:00:00Z", actualizadoEn: "2026-03-14T12:00:00Z",
};
const sinConsumo: Vuelo = (() => {
  const { consumidoL: _omitido, ...resto } = base;
  return { ...resto, id: "2", horaInicio: "12:00", horaDespegue: "12:00", horaAterrizaje: "13:00", horaFin: "13:00" };
})();

describe("Consumido (L) opcional", () => {
  it("el formulario lo acepta vacío y el registro no guarda el campo", () => {
    const f = { ...formularioDesdeRegistro(base), consumidoL: "" };
    expect(validarFormulario(f, HOY).errores.consumidoL).toBeUndefined();
    const r = construirRegistro(f, "x", "2026-03-14T12:00:00Z");
    expect("consumidoL" in r).toBe(false);
    expect(formularioDesdeRegistro(r).consumidoL).toBe("");
  });

  it("un valor escrito sigue validándose", () => {
    const f = { ...formularioDesdeRegistro(base), consumidoL: "-1" };
    expect(validarFormulario(f, HOY).errores.consumidoL).toBeTruthy();
  });

  it("sin consumo: L/h es null y la lista muestra —", () => {
    expect(consumoLh(sinConsumo)).toBeNull();
    expect(filaLista(sinConsumo).consumo).toBe("—");
  });

  it("el consumo medio solo usa el bloque de los registros con consumo", () => {
    const t = totales([base, sinConsumo], { tipo: "total" });
    expect(t.bloqueMin).toBe(120);
    expect(t.consumidoDec).toBe(200);
    expect(t.consumoMedioLh).toBe(20); // 20 L en 1 h, no 20 L en 2 h
  });

  it("el CSV deja la celda vacía", () => {
    const [cabecera, linea] = aCsv([sinConsumo]).replace(/^\uFEFF/, "").split("\r\n");
    const columna = cabecera!.split(";").indexOf("consumido_l");
    expect(columna).toBeGreaterThan(-1);
    expect(linea!.split(";")[columna]).toBe("");
  });

  it("restaurar JSON sin consumidoL es válido", () => {
    const { consumidoL: _o, ...sin } = base;
    const r = validarCopia({ app: "bitacora", version: 1, exportadoEn: "", aviones: [], registros: [sin] }, HOY);
    expect(r.ok).toBe(true);
  });
});
