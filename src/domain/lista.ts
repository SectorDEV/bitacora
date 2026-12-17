// Lista de registros: orden y datos de cada fila (SPEC 6.1).
import { bloqueMin, vueloMin } from "./calculos";
import { aDecimas } from "./cuentahoras";
import { textoDuracion, textoFecha, textoLitros } from "./formato";
import type { Registro } from "./tipos";

/** Del más reciente al más antiguo: por fecha y, el mismo día, por hora de inicio. */
export function ordenarRecientes(registros: Registro[]): Registro[] {
  return [...registros].sort((a, b) => (b.fecha + b.horaInicio).localeCompare(a.fecha + a.horaInicio));
}

export interface FilaLista {
  id: string;
  tipo: Registro["tipo"];
  fecha: string; // dd/mm/aaaa
  matricula: string;
  vuelo: string; // "1:15", o "—" en un mantenimiento
  bloque: string;
  consumido: string; // "28,0 L"
  /** "LECU → LEVS · travesía": solo en un vuelo con aeródromos o tipo de vuelo; si no, "". */
  detalle: string;
}

/** Ruta y tipo de vuelo de una fila (SPEC 6.1). Un aeródromo que falta se muestra como "—". */
export function textoDetalle(reg: Registro): string {
  if (reg.tipo !== "vuelo") return "";
  const { aerodromoSalida: salida, aerodromoLlegada: llegada, tipoVuelo } = reg;
  const ruta = salida || llegada ? `${salida || "—"} → ${llegada || "—"}` : "";
  return [ruta, tipoVuelo ?? ""].filter(Boolean).join(" · ");
}

export function filaLista(reg: Registro): FilaLista {
  return {
    id: reg.id,
    tipo: reg.tipo,
    fecha: textoFecha(reg.fecha),
    matricula: reg.matricula,
    vuelo: textoDuracion(vueloMin(reg)),
    bloque: textoDuracion(bloqueMin(reg)),
    consumido: `${textoLitros(aDecimas(reg.consumidoL))} L`,
    detalle: textoDetalle(reg),
  };
}
