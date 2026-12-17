// Catálogo de aviones (SPEC 3.2): pares {avion, matricula}, sin dos entradas con la misma
// matrícula. Borrar o renombrar una entrada NO modifica los registros ya guardados: cada
// registro guarda su propia copia de avion y matricula.
import type { AvionCatalogo } from "./copia";
import { MAX_AERODROMO } from "./tipos";

export interface ErroresAvion {
  avion?: string;
  matricula?: string;
}

export type ResultadoAvion =
  { ok: true; avion: AvionCatalogo } | { ok: false; errores: ErroresAvion };

/** Matrícula como se guarda: sin espacios en los extremos y en mayúsculas. */
export function normalizarMatricula(texto: string): string {
  return texto.trim().toUpperCase();
}

/** Campo base: indicativo del aeródromo habitual. En mayúsculas, sin espacios en los extremos; puede quedar vacío. */
export function normalizarCampoBase(texto: string): { ok: true; valor: string } | { ok: false; error: string } {
  const valor = texto.trim().toUpperCase();
  if (valor.length > MAX_AERODROMO) return { ok: false, error: `Máximo ${MAX_AERODROMO} caracteres.` };
  return { ok: true, valor };
}

/**
 * Valida una entrada nueva o editada. `matriculaOriginal` es la matrícula que tenía la entrada
 * al editarla: así no se compara consigo misma. Devuelve la entrada ya normalizada.
 */
export function validarAvion(
  entrada: { avion: string; matricula: string },
  catalogo: AvionCatalogo[],
  matriculaOriginal?: string,
): ResultadoAvion {
  const avion = entrada.avion.trim();
  const matricula = normalizarMatricula(entrada.matricula);
  const errores: ErroresAvion = {};

  if (!avion) errores.avion = "Falta el modelo.";
  if (!matricula) errores.matricula = "Falta la matrícula.";
  else if (
    catalogo.some(
      (a) => a.matricula === matricula && a.matricula !== matriculaOriginal,
    )
  ) {
    errores.matricula = "Ya hay un avión con esa matrícula.";
  }

  return Object.keys(errores).length > 0
    ? { ok: false, errores }
    : { ok: true, avion: { avion, matricula } };
}
