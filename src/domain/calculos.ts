// Cálculos por registro (SPEC 4). Todo en enteros: minutos y décimas.
//
// Estas funciones NO validan el orden de las horas: con fin < inicio o
// aterrizaje < despegue devuelven valores negativos; con una hora inválida o a medio escribir devuelven null. Lo detectan las reglas
// E3/E4/E6 de validacion.ts, que deben ejecutarse antes de mostrar o guardar
// resultados.
import { aDecimas } from "./cuentahoras";
import { horaAMinutos } from "./tiempo";
import type { Registro } from "./tipos";

/** Diferencia fin − inicio en minutos; null si alguna hora no es válida (p. ej. a medio escribir). */
function diferencia(inicio: string, fin: string): number | null {
  const i = horaAMinutos(inicio);
  const f = horaAMinutos(fin);
  return i === null || f === null ? null : f - i;
}

/** Tiempo de bloque en minutos (vuelo y mantenimiento); null si falta una hora válida. */
export function bloqueMin(reg: Registro): number | null {
  return diferencia(reg.horaInicio, reg.horaFin);
}

/** Tiempo de vuelo en minutos; null en un mantenimiento o si falta una hora válida. */
export function vueloMin(reg: Registro): number | null {
  if (reg.tipo !== "vuelo") return null;
  return diferencia(reg.horaDespegue, reg.horaAterrizaje);
}

/** Horas de cuentahoras, en décimas enteras (1,4 h -> 14). */
export function cuentahorasDec(reg: Registro): number {
  return aDecimas(reg.cuentahorasFin) - aDecimas(reg.cuentahorasInicio);
}

/**
 * Consumo en L/h con 1 decimal a partir de litros (en décimas) y minutos de bloque.
 * Es la fórmula única: la usan el consumo de un registro y el consumo medio de un periodo.
 * Devuelve null si el bloque es 0 o no existe (nunca divide por cero).
 */
export function consumoDesde(litrosDec: number, bloque: number | null): number | null {
  if (bloque === null || bloque === 0) return null;
  // décimas de L * 60 / minutos = décimas de L/h; se redondea una sola vez.
  return Math.round((litrosDec * 60) / bloque) / 10;
}

/** Consumo en L/h de un registro; null si no se puede calcular. */
export function consumoLh(reg: Registro): number | null {
  if (reg.consumidoL === undefined) return null; // sin consumo anotado
  return consumoDesde(aDecimas(reg.consumidoL), bloqueMin(reg));
}
