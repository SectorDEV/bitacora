// Navegación entre periodos de la pantalla Totales (SPEC 6.3).

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export interface AnioMes {
  anio: number;
  mes: number; // 1 a 12
}

/** Año y mes de una fecha "AAAA-MM-DD". */
export function anioMesDe(fecha: string): AnioMes {
  return { anio: Number(fecha.slice(0, 4)), mes: Number(fecha.slice(5, 7)) };
}

/** Avanza (+1) o retrocede (-1) meses, saltando de año si hace falta. */
export function desplazarMes({ anio, mes }: AnioMes, meses: number): AnioMes {
  const indice = anio * 12 + (mes - 1) + meses;
  return { anio: Math.floor(indice / 12), mes: (indice % 12) + 1 };
}

/** "marzo de 2026". */
export function textoMes({ anio, mes }: AnioMes): string {
  return `${MESES[mes - 1]} de ${anio}`;
}

/** Inicial de cada mes, para el eje de los gráficos. */
export const INICIALES_MES = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
