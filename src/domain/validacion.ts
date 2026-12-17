// Validaciones (SPEC 5). Versión parcial de la iteración 1: solo las reglas que
// impiden cálculos absurdos (E3, E4 y la parte de "negativo" de E6). La
// iteración 3 añade el resto (E1, E2, E5, E7–E9, decimales de E6 y el aviso A1).
import { decimasAMinutos } from "./cuentahoras";
import { textoCuentahoras } from "./formato";
import { formatearDuracion, horaAMinutos } from "./tiempo";
import type { Registro } from "./tipos";

export interface ErrorValidacion {
  codigo: "E3" | "E4" | "E6";
  campo: string;
  mensaje: string;
}

const NOTA_MEDIANOCHE = "Los vuelos no cruzan la medianoche.";

export function validar(reg: Registro): ErrorValidacion[] {
  const errores: ErrorValidacion[] = [];
  const inicio = horaAMinutos(reg.horaInicio);
  const fin = horaAMinutos(reg.horaFin);

  if (reg.tipo === "vuelo") {
    const despegue = horaAMinutos(reg.horaDespegue);
    const aterrizaje = horaAMinutos(reg.horaAterrizaje);
    // Si alguna hora no es válida es un E2 (iteración 3): aquí no se compara.
    if (inicio !== null && despegue !== null && aterrizaje !== null && fin !== null) {
      if (!(inicio <= despegue && despegue < aterrizaje && aterrizaje <= fin)) {
        errores.push({
          codigo: "E3",
          campo: "horas",
          mensaje: `Debe cumplirse inicio ≤ despegue < aterrizaje ≤ fin. ${NOTA_MEDIANOCHE}`,
        });
      }
    }
    if (reg.repostadoL !== undefined && reg.repostadoL < 0) {
      errores.push({ codigo: "E6", campo: "repostadoL", mensaje: "Los litros no pueden ser negativos." });
    }
  } else if (inicio !== null && fin !== null && !(inicio < fin)) {
    errores.push({
      codigo: "E4",
      campo: "horas",
      mensaje: `La hora de apagado debe ser posterior a la de encendido. ${NOTA_MEDIANOCHE}`,
    });
  }

  if (reg.consumidoL !== undefined && reg.consumidoL < 0) {
    errores.push({ codigo: "E6", campo: "consumidoL", mensaje: "Los litros no pueden ser negativos." });
  }
  return errores;
}

/** Umbral de A1: 6 minutos (= 0,1 h de cuentahoras), incluido. */
export const UMBRAL_A1_MIN = 6;

/**
 * Aviso A1: el equivalente en minutos del cuentahoras difiere del tiempo de
 * bloque en 6 minutos o más. Compara en minutos enteros y no bloquea el guardado.
 */
export function avisoA1(bloqueMin: number, cuentahorasDec: number): string | null {
  const equivalente = decimasAMinutos(cuentahorasDec);
  const diferencia = Math.abs(equivalente - bloqueMin);
  if (diferencia < UMBRAL_A1_MIN) return null;
  return (
    `El cuentahoras marca ${textoCuentahoras(cuentahorasDec)} y el bloque ${formatearDuracion(bloqueMin)}: ` +
    `difieren en ${diferencia} min. Revisa las lecturas.`
  );
}
