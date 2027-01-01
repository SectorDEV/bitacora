// Lista de registros: orden y datos de cada fila (SPEC 6.1).
import { bloqueMin, consumoLh, cuentahorasDec, vueloMin } from "./calculos";
import { aDecimas, formatearCuentahoras } from "./cuentahoras";
import { SIN_VALOR, textoConsumo, textoCuentahoras, textoDuracion, textoFecha, textoLitros } from "./formato";
import type { Registro, TipoVuelo } from "./tipos";

/** Del más reciente al más antiguo: por fecha y, el mismo día, por hora de inicio. */
export function ordenarRecientes(registros: Registro[]): Registro[] {
  return [...registros].sort((a, b) => (b.fecha + b.horaInicio).localeCompare(a.fecha + a.horaInicio));
}

/** Filtro de la lista por tipo: "" = todos; "sin-tipo" = vuelos sin tipo; "mantenimiento" = solo mantenimientos. */
export type FiltroTipo = "" | TipoVuelo | "sin-tipo" | "mantenimiento";

export function filtrarPorTipo(registros: Registro[], filtro: FiltroTipo): Registro[] {
  if (filtro === "") return registros;
  return registros.filter((r) => {
    if (filtro === "mantenimiento") return r.tipo === "mantenimiento";
    if (r.tipo !== "vuelo") return false;
    return filtro === "sin-tipo" ? r.tipoVuelo === undefined : r.tipoVuelo === filtro;
  });
}

export interface FilaLista {
  id: string;
  tipo: Registro["tipo"];
  fecha: string; // dd/mm/aaaa
  matricula: string;
  vuelo: string; // "1:15", o "—" en un mantenimiento
  bloque: string;
  consumo: string; // consumo horario, "17,7 L/h" (o "—" si el bloque es 0)
  /** "LECU → LEVS · travesía": solo en un vuelo con aeródromos o tipo de vuelo; si no, "". */
  detalle: string;
  /** Resto de datos registrados, ya con el texto que se muestra (la ficha los pinta sin calcular). */
  avion: string;
  horaInicio: string;
  horaFin: string;
  /** Solo en un vuelo; "" en un mantenimiento. */
  horaDespegue: string;
  horaAterrizaje: string;
  /** "6430,8 → 6431,4". */
  cuentahoras: string;
  /** Diferencia de cuentahoras: "0,6 h (0:36)". */
  cuentahorasDif: string;
  /** Número de aterrizajes; "—" si falta (vuelos antiguos); "" en un mantenimiento. */
  aterrizajes: string;
  /** "20,0 L"; "" si no se anotó. Repostado solo existe en un vuelo. */
  repostado: string;
  consumido: string;
  observaciones: string;
}

/** Ruta y tipo de vuelo de una fila (SPEC 6.1). Un aeródromo que falta se muestra como "—". */
export function textoDetalle(reg: Registro): string {
  if (reg.tipo !== "vuelo") return "";
  const { aerodromoSalida: salida, aerodromoLlegada: llegada, tipoVuelo } = reg;
  const ruta = salida || llegada ? `${salida || "—"} → ${llegada || "—"}` : "";
  return [ruta, tipoVuelo ?? ""].filter(Boolean).join(" · ");
}

const litros = (valor: number | undefined): string => (valor === undefined ? "" : `${textoLitros(aDecimas(valor))} L`);

export function filaLista(reg: Registro): FilaLista {
  const vuelo = reg.tipo === "vuelo" ? reg : null;
  return {
    id: reg.id,
    tipo: reg.tipo,
    fecha: textoFecha(reg.fecha),
    matricula: reg.matricula,
    vuelo: textoDuracion(vueloMin(reg)),
    bloque: textoDuracion(bloqueMin(reg)),
    consumo: textoConsumo(consumoLh(reg)),
    detalle: textoDetalle(reg),
    avion: reg.avion,
    horaInicio: reg.horaInicio,
    horaFin: reg.horaFin,
    horaDespegue: vuelo?.horaDespegue ?? "",
    horaAterrizaje: vuelo?.horaAterrizaje ?? "",
    cuentahoras: `${formatearCuentahoras(aDecimas(reg.cuentahorasInicio))} → ${formatearCuentahoras(aDecimas(reg.cuentahorasFin))}`,
    cuentahorasDif: textoCuentahoras(cuentahorasDec(reg)),
    aterrizajes: vuelo ? (vuelo.aterrizajes === undefined ? SIN_VALOR : String(vuelo.aterrizajes)) : "",
    repostado: litros(vuelo?.repostadoL),
    consumido: litros(reg.consumidoL),
    observaciones: reg.observaciones ?? "",
  };
}
