// Selección de registros para exportar el CSV: rango de fechas y avión (SPEC 7.1).
import type { Registro } from "./tipos";

export interface OpcionesExportacion {
  /** "AAAA-MM-DD" o "" (sin límite inferior). Inclusive. */
  desde: string;
  /** "AAAA-MM-DD" o "" (sin límite superior). Inclusive. */
  hasta: string;
  /** Matrícula o "" (todos los aviones). */
  matricula: string;
}

/** El rango es válido si falta alguno de los extremos o `desde` no es posterior a `hasta`. */
export function rangoValido({ desde, hasta }: Pick<OpcionesExportacion, "desde" | "hasta">): boolean {
  return desde === "" || hasta === "" || desde <= hasta;
}

export function filtrarParaExportar(registros: Registro[], op: OpcionesExportacion): Registro[] {
  return registros.filter(
    (r) =>
      (op.desde === "" || r.fecha >= op.desde) &&
      (op.hasta === "" || r.fecha <= op.hasta) &&
      (op.matricula === "" || r.matricula === op.matricula),
  );
}
