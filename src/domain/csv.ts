// Exportación a CSV para Excel español (SPEC 7.1): separador ";", decimal con
// coma, UTF-8 con BOM, saltos CRLF. Una fila por registro, con los campos y los
// valores calculados. Los campos que no aplican al tipo quedan vacíos.
import { bloqueMin, consumoLh, cuentahorasDec, vueloMin } from "./calculos";
import { aDecimas, decimasAMinutos, formatearCuentahoras } from "./cuentahoras";
import { textoLitros } from "./formato";
import { formatearDuracion } from "./tiempo";
import type { Registro } from "./tipos";

export const BOM_UTF8 = "﻿";

export const COLUMNAS_CSV = [
  "tipo",
  "fecha",
  "avion",
  "matricula",
  "tipo_vuelo",
  "aerodromo_salida",
  "aerodromo_llegada",
  "repostado_l",
  "hora_inicio",
  "cuentahoras_inicio",
  "hora_despegue",
  "hora_aterrizaje",
  "hora_fin",
  "cuentahoras_fin",
  "aterrizajes",
  "consumido_l",
  "tiempo_bloque",
  "tiempo_vuelo",
  "horas_cuentahoras",
  "cuentahoras_hmm",
  "consumo_lh",
  "observaciones",
] as const;

/** Entre comillas si lleva ";", comillas o saltos de línea; las comillas internas se duplican. */
export function celdaCsv(texto: string): string {
  return /[;"\r\n]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
}

const decimal = (valor: number): string =>
  formatearCuentahoras(aDecimas(valor)); // 1 decimal, con coma
const duracion = (min: number | null): string =>
  min === null ? "" : formatearDuracion(min);

function filaCsv(r: Registro): string[] {
  const vuelo = r.tipo === "vuelo" ? r : null;
  const dec = cuentahorasDec(r);
  const consumo = consumoLh(r);
  return [
    r.tipo,
    r.fecha,
    r.avion,
    r.matricula,
    vuelo?.tipoVuelo ?? "",
    vuelo?.aerodromoSalida ?? "",
    vuelo?.aerodromoLlegada ?? "",
    vuelo?.repostadoL === undefined
      ? ""
      : textoLitros(aDecimas(vuelo.repostadoL)),
    r.horaInicio,
    decimal(r.cuentahorasInicio),
    vuelo?.horaDespegue ?? "",
    vuelo?.horaAterrizaje ?? "",
    r.horaFin,
    decimal(r.cuentahorasFin),
    vuelo?.aterrizajes === undefined ? "" : String(vuelo.aterrizajes),
    r.consumidoL === undefined ? "" : textoLitros(aDecimas(r.consumidoL)),
    duracion(bloqueMin(r)),
    duracion(vueloMin(r)),
    formatearCuentahoras(dec),
    formatearDuracion(decimasAMinutos(dec)),
    consumo === null ? "" : formatearCuentahoras(Math.round(consumo * 10)),
    r.observaciones ?? "",
  ];
}

/** Contenido completo del archivo: BOM, cabecera y una fila por registro (cronológico). */
export function aCsv(registros: Registro[]): string {
  const orden = [...registros].sort((a, b) =>
    (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio),
  );
  const lineas = [
    COLUMNAS_CSV.join(";"),
    ...orden.map((r) => filaCsv(r).map(celdaCsv).join(";")),
  ];
  return BOM_UTF8 + lineas.join("\r\n") + "\r\n";
}
