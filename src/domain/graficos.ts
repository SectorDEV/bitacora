// Series de datos de los cuatro gráficos (SPEC 6.4). Solo datos y textos: el dibujo
// vive en la interfaz. Todo sale de las mismas sumas en enteros que la pantalla Totales.
import { consumoLh } from "./calculos";
import { formatearCuentahoras } from "./cuentahoras";
import {
  textoConsumo,
  textoCuentahoras,
  textoDuracion,
  textoFecha,
} from "./formato";
import { formatearDuracion } from "./tiempo";
import type { Registro } from "./tipos";
import { aplicarFiltro, matriculas, totales, type Filtro } from "./totales";

export const ULTIMOS_REGISTROS = 30;

/** Serie del gráfico de horas por mes: bloque y vuelo en minutos, cuentahoras en décimas. */
export type SerieHoras = "bloque" | "vuelo" | "cuentahoras";

export interface BarraMes {
  mes: number; // 1 a 12
  valor: number;
  /** Valor exacto para mostrar al pulsar: "2:00", "1:15" o "1,8 h (1:48)". */
  texto: string;
}

/** 6.4.1: los 12 meses del año con la serie elegida. Respeta el filtro. */
export function horasPorMes(
  registros: Registro[],
  anio: number,
  serie: SerieHoras,
  filtro: Filtro,
): BarraMes[] {
  return Array.from({ length: 12 }, (_, i) => {
    const mes = i + 1;
    const t = totales(registros, { tipo: "mes", anio, mes }, filtro);
    if (serie === "cuentahoras")
      return {
        mes,
        valor: t.cuentahorasDec,
        texto: textoCuentahoras(t.cuentahorasDec),
      };
    const valor = serie === "bloque" ? t.bloqueMin : t.vueloMin;
    return { mes, valor, texto: textoDuracion(valor) };
  });
}

/** Etiqueta del eje vertical del gráfico de horas: "h:mm" o decimal con coma. */
export function textoEjeHoras(valor: number, serie: SerieHoras): string {
  return serie === "cuentahoras"
    ? formatearCuentahoras(valor)
    : formatearDuracion(valor);
}

export interface PuntoMes {
  mes: number;
  /** Consumo medio del mes en L/h; null si el mes no tiene registros (no se dibuja). */
  valor: number | null;
  texto: string;
}

/** 6.4.2: consumo medio de cada mes (litros del mes ÷ horas de bloque del mes). Respeta el filtro. */
export function consumoMedioPorMes(
  registros: Registro[],
  anio: number,
  filtro: Filtro,
): PuntoMes[] {
  return Array.from({ length: 12 }, (_, i) => {
    const mes = i + 1;
    const valor = totales(
      registros,
      { tipo: "mes", anio, mes },
      filtro,
    ).consumoMedioLh;
    return { mes, valor, texto: textoConsumo(valor) };
  });
}

export interface PuntoRegistro {
  id: string;
  tipo: Registro["tipo"];
  valor: number;
  /** "17,7 L/h". */
  texto: string;
  /** "14/03/2026 · EC-ABC", para identificar el punto. */
  titulo: string;
}

/**
 * 6.4.3: consumo horario de los últimos 30 registros (por fecha y hora de inicio).
 * Los de bloque 0 no tienen consumo y no se dibujan. Respeta el filtro.
 */
export function consumoPorRegistro(
  registros: Registro[],
  filtro: Filtro,
): PuntoRegistro[] {
  const ultimos = [...aplicarFiltro(registros, filtro)] // copia: sort no debe tocar la entrada
    .sort((a, b) =>
      (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio),
    )
    .slice(-ULTIMOS_REGISTROS);
  const puntos: PuntoRegistro[] = [];
  for (const r of ultimos) {
    const valor = consumoLh(r);
    if (valor === null) continue;
    puntos.push({
      id: r.id,
      tipo: r.tipo,
      valor,
      texto: textoConsumo(valor),
      titulo: `${textoFecha(r.fecha)} · ${r.matricula}`,
    });
  }
  return puntos;
}

export interface BarraAvion {
  matricula: string;
  bloqueMin: number;
  texto: string;
}

/** 6.4.4: tiempo de bloque total de cada matrícula, de mayor a menor. IGNORA el filtro. */
export function horasPorAvion(registros: Registro[]): BarraAvion[] {
  return matriculas(registros)
    .map((matricula) => {
      const minutos = totales(
        registros,
        { tipo: "total" },
        matricula,
      ).bloqueMin;
      return { matricula, bloqueMin: minutos, texto: textoDuracion(minutos) };
    })
    .sort(
      (a, b) =>
        b.bloqueMin - a.bloqueMin ||
        a.matricula.localeCompare(b.matricula, "es"),
    );
}
