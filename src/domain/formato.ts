// Texto que ve el usuario (SPEC 2): un solo sitio para los formatos, así la
// interfaz solo pinta lo que devuelven estas funciones.
import { decimasAMinutos, formatearCuentahoras } from "./cuentahoras";
import { formatearDuracion } from "./tiempo";
import type { Totales } from "./totales";

export const SIN_VALOR = "—";

/** Duración en minutos -> "1:35"; null -> "—". */
export function textoDuracion(minutos: number | null): string {
  return minutos === null ? SIN_VALOR : formatearDuracion(minutos);
}

/** Décimas de cuentahoras -> "1,4 h (1:24)". */
export function textoCuentahoras(decimas: number): string {
  return `${formatearCuentahoras(decimas)} h (${formatearDuracion(decimasAMinutos(decimas))})`;
}

/** Consumo en L/h -> "17,7 L/h" (con coma); null -> "—". */
export function textoConsumo(lh: number | null): string {
  if (lh === null) return SIN_VALOR;
  return `${lh.toFixed(1).replace(".", ",")} L/h`;
}

/** Litros en décimas -> "40,0" (coma y 1 decimal). */
export function textoLitros(decimas: number): string {
  return formatearCuentahoras(decimas);
}

/** "2026-03-14" -> "14/03/2026" (formato de la interfaz). */
export function textoFecha(iso: string): string {
  const [anio, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${anio}`;
}

/** Los totales de un periodo, ya con el texto que se muestra (nunca se suman textos). */
export interface TextoTotales {
  vuelos: string;
  mantenimientos: string;
  vuelo: string;
  aterrizajes: string;
  bloque: string;
  cuentahoras: string;
  repostado: string;
  consumido: string;
  consumoMedio: string;
}

export function textoTotales(t: Totales): TextoTotales {
  return {
    vuelos: String(t.vuelos),
    mantenimientos: String(t.mantenimientos),
    vuelo: textoDuracion(t.vueloMin),
    aterrizajes: String(t.aterrizajes),
    bloque: textoDuracion(t.bloqueMin),
    cuentahoras: textoCuentahoras(t.cuentahorasDec),
    repostado: `${textoLitros(t.repostadoDec)} L`,
    consumido: `${textoLitros(t.consumidoDec)} L`,
    consumoMedio: textoConsumo(t.consumoMedioLh),
  };
}
