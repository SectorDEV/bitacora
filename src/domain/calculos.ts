// Cálculos por registro (SPEC 4). Todo en enteros: minutos y décimas.
//
// Estas funciones NO validan el orden de las horas: con fin < inicio o
// aterrizaje < despegue devuelven valores negativos. Decidido: eso lo detectan
// las reglas E3/E4/E5 de validacion.ts (iteración 3), que deben ejecutarse
// antes de mostrar o guardar resultados.
import { aDecimas } from "./cuentahoras";
import { horaAMinutos } from "./tiempo";
import type { Registro } from "./tipos";

function minutos(hora: string): number {
  const m = horaAMinutos(hora);
  if (m === null) throw new Error(`Hora no válida: "${hora}"`);
  return m;
}

/** Tiempo de bloque en minutos (vuelo y mantenimiento). */
export function bloqueMin(reg: Registro): number {
  return minutos(reg.horaFin) - minutos(reg.horaInicio);
}

/** Tiempo de vuelo en minutos; null en un mantenimiento. */
export function vueloMin(reg: Registro): number | null {
  if (reg.tipo !== "vuelo") return null;
  return minutos(reg.horaAterrizaje) - minutos(reg.horaDespegue);
}

/** Horas de cuentahoras, en décimas enteras (1,4 h -> 14). */
export function cuentahorasDec(reg: Registro): number {
  return aDecimas(reg.cuentahorasFin) - aDecimas(reg.cuentahorasInicio);
}

/** Consumo en L/h con 1 decimal; null si el bloque es 0 (nunca divide por cero). */
export function consumoLh(reg: Registro): number | null {
  const bloque = bloqueMin(reg);
  if (bloque === 0) return null;
  // litros (décimas) * 60 / minutos = décimas de L/h; se redondea una sola vez.
  return Math.round((aDecimas(reg.consumidoL) * 60) / bloque) / 10;
}
