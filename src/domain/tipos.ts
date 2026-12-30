// Tipos del registro (SPEC 3.1). Aquí los datos tienen el formato "legible"
// con el que se guardan: horas "HH:mm" y cuentahoras/litros como números
// decimales (1234.5). Los enteros (minutos y décimas) solo existen dentro de
// las funciones de cálculo.

export type TipoVuelo = "local" | "travesía" | "instrucción" | "otro";

/** Tipos de vuelo permitidos (SPEC 3.1) y longitud máxima de un aeródromo (E9). */
export const TIPOS_VUELO: readonly TipoVuelo[] = ["local", "travesía", "instrucción", "otro"];
export const MAX_AERODROMO = 40;
/** Máximo de aterrizajes en un vuelo (tope de cordura para detectar erratas). */
export const MAX_ATERRIZAJES = 99;

interface RegistroBase {
  id: string;
  fecha: string; // AAAA-MM-DD
  avion: string;
  matricula: string;
  horaInicio: string; // "HH:mm"
  cuentahorasInicio: number;
  horaFin: string;
  cuentahorasFin: number;
  /** Litros consumidos. Opcional: puede quedar vacío si no se anotó. */
  consumidoL?: number;
  observaciones?: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface Vuelo extends RegistroBase {
  tipo: "vuelo";
  tipoVuelo?: TipoVuelo;
  aerodromoSalida?: string;
  aerodromoLlegada?: string;
  repostadoL?: number;
  horaDespegue: string;
  horaAterrizaje: string;
  /** Número de aterrizajes (entero ≥ 1). Los vuelos anteriores a la v2 del esquema no lo tienen. */
  aterrizajes?: number;
}

export interface Mantenimiento extends RegistroBase {
  tipo: "mantenimiento";
}

export type Registro = Vuelo | Mantenimiento;
