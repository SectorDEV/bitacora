// Totales por periodo y filtro por avión (SPEC 4). Todo se suma en enteros:
// minutos y décimas. Los registros deben estar ya validados; si una hora no es
// válida se lanza un error en vez de sumar un valor falso.
import { aDecimas } from "./cuentahoras";
import { bloqueMin, consumoDesde, cuentahorasDec, vueloMin } from "./calculos";
import type { Registro } from "./tipos";

/** Un mes concreto, un año completo o todo. `mes` va de 1 a 12. */
export type Periodo =
  | { tipo: "mes"; anio: number; mes: number }
  | { tipo: "anio"; anio: number }
  | { tipo: "total" };

/** Matrícula elegida, o null para "Todos". */
export type Filtro = string | null;

export interface Totales {
  vuelos: number;
  mantenimientos: number;
  bloqueMin: number;
  vueloMin: number;
  /** Suma de aterrizajes; los vuelos sin dato (anteriores a la v2) no suman. */
  aterrizajes: number;
  cuentahorasDec: number;
  repostadoDec: number;
  consumidoDec: number;
  /** Bloque solo de los registros con consumo anotado: es el divisor del consumo medio. */
  bloqueConConsumoMin: number;
  /** Litros consumidos ÷ horas de bloque de los registros que tienen consumo (no la media de consumos); null si es 0. */
  consumoMedioLh: number | null;
}

function requerido(valor: number | null, reg: Registro): number {
  if (valor === null) throw new Error(`Registro con horas no válidas: ${reg.id}`);
  return valor;
}

/** ¿La fecha "AAAA-MM-DD" pertenece al periodo? */
export function enPeriodo(fecha: string, periodo: Periodo): boolean {
  if (periodo.tipo === "total") return true;
  const anio = Number(fecha.slice(0, 4));
  if (periodo.tipo === "anio") return anio === periodo.anio;
  return anio === periodo.anio && Number(fecha.slice(5, 7)) === periodo.mes;
}

/** Aplica el filtro por avión (por matrícula). */
export function aplicarFiltro(registros: Registro[], filtro: Filtro): Registro[] {
  return filtro === null ? registros : registros.filter((r) => r.matricula === filtro);
}

/** Opciones del selector, sin "Todos": matrículas distintas en orden alfabético. */
export function matriculas(registros: Registro[]): string[] {
  return [...new Set(registros.map((r) => r.matricula))].sort((a, b) => a.localeCompare(b, "es"));
}

/** Si la matrícula filtrada ya no tiene registros, el filtro vuelve a "Todos". */
export function filtroVigente(registros: Registro[], filtro: Filtro): Filtro {
  return filtro !== null && registros.some((r) => r.matricula === filtro) ? filtro : null;
}

/** Totales de un periodo, sobre los registros que cumplen el filtro. */
export function totales(registros: Registro[], periodo: Periodo, filtro: Filtro = null): Totales {
  const t: Totales = {
    vuelos: 0,
    mantenimientos: 0,
    bloqueMin: 0,
    vueloMin: 0,
    aterrizajes: 0,
    cuentahorasDec: 0,
    repostadoDec: 0,
    consumidoDec: 0,
    bloqueConConsumoMin: 0,
    consumoMedioLh: null,
  };
  for (const r of aplicarFiltro(registros, filtro)) {
    if (!enPeriodo(r.fecha, periodo)) continue;
    const bloque = requerido(bloqueMin(r), r);
    t.bloqueMin += bloque;
    t.cuentahorasDec += cuentahorasDec(r);
    if (r.consumidoL !== undefined) {
      t.consumidoDec += aDecimas(r.consumidoL);
      t.bloqueConConsumoMin += bloque; // un registro sin consumo no baja la media
    }
    if (r.tipo === "vuelo") {
      t.vuelos += 1;
      t.vueloMin += requerido(vueloMin(r), r);
      t.aterrizajes += r.aterrizajes ?? 0;
      t.repostadoDec += aDecimas(r.repostadoL ?? 0); // vacío cuenta 0
    } else {
      t.mantenimientos += 1;
    }
  }
  t.consumoMedioLh = consumoDesde(t.consumidoDec, t.bloqueConConsumoMin);
  return t;
}
