// Lógica pura del formulario de vuelo y de mantenimiento: recibe lo que el usuario ha escrito
// (todo texto), valida en vivo y calcula los tiempos. La interfaz solo pinta.
// La fecha de hoy entra como parámetro (E7): el dominio no usa `Date`.
import {
  aDecimas,
  formatearCuentahoras,
  MAX_CUENTAHORAS_DEC,
  MAX_LITROS_DEC,
  parsearConTope,
  parsearCuentahoras,
} from "./cuentahoras";
import { consumoDesde } from "./calculos";
import { textoConsumo, textoCuentahoras, textoDuracion } from "./formato";
import { horaAMinutos, minutosAHora } from "./tiempo";
import { MAX_AERODROMO, MAX_ATERRIZAJES, TIPOS_VUELO, type Mantenimiento, type Registro, type TipoVuelo, type Vuelo } from "./tipos";
import { avisoA1, validar } from "./validacion";

/** Lo escrito en cada campo, tal cual (texto). */
export interface FormularioRegistro {
  tipo: "vuelo" | "mantenimiento";
  fecha: string; // AAAA-MM-DD
  avion: string;
  matricula: string;
  horaInicio: string;
  cuentahorasInicio: string;
  horaDespegue: string;
  horaAterrizaje: string;
  horaFin: string;
  cuentahorasFin: string;
  /** Entero ≥ 1; solo existe en un vuelo. */
  aterrizajes: string;
  repostadoL: string;
  consumidoL: string;
  /** Detalles (opcionales): el tipo de vuelo y los aeródromos solo existen en un vuelo. */
  tipoVuelo: string; // "" o uno de TIPOS_VUELO
  aerodromoSalida: string;
  aerodromoLlegada: string;
  observaciones: string;
}

/** "horas" agrupa el error E3/E4 (orden de las horas). */
export type CampoFormulario = keyof FormularioRegistro | "horas";
export type ErroresFormulario = Partial<Record<CampoFormulario, string>>;

export interface ResultadoValidacion {
  errores: ErroresFormulario;
  avisos: string[];
}

export const MAX_OBSERVACIONES = 500;

export function formularioVacio(hoy: string, tipo: FormularioRegistro["tipo"] = "vuelo"): FormularioRegistro {
  return {
    tipo,
    fecha: hoy,
    avion: "",
    matricula: "",
    horaInicio: "",
    cuentahorasInicio: "",
    horaDespegue: "",
    horaAterrizaje: "",
    horaFin: "",
    cuentahorasFin: "",
    aterrizajes: "",
    repostadoL: "",
    consumidoL: "",
    tipoVuelo: "",
    aerodromoSalida: "",
    aerodromoLlegada: "",
    observaciones: "",
  };
}

/**
 * Formulario de un vuelo nuevo: tipo de vuelo "local" y, si hay campo base, ese aeródromo
 * como salida y llegada (el usuario puede cambiarlos). Lleva 1 aterrizaje, lo más habitual.
 */
export function formularioNuevo(hoy: string, campoBase = ""): FormularioRegistro {
  return { ...formularioVacio(hoy), aterrizajes: "1", tipoVuelo: "local", aerodromoSalida: campoBase, aerodromoLlegada: campoBase };
}

/** Número guardado (1235.9) -> texto para el campo, con coma ("1235,9"). */
export function cuentahorasATexto(valor: number): string {
  return formatearCuentahoras(aDecimas(valor));
}

function diasDelMes(anio: number, mes: number): number {
  if (mes === 2) return anio % 4 === 0 && (anio % 100 !== 0 || anio % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(mes) ? 30 : 31;
}

/** ¿Es una fecha real "AAAA-MM-DD"? (sin usar Date) */
export function fechaValida(texto: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!m) return false;
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= diasDelMes(anio, mes);
}

const MSG_CUENTAHORAS = "Número sin negativos, con un decimal como máximo y hasta 999.999,9.";
const MSG_LITROS = "Número sin negativos, con un decimal como máximo y hasta 9.999,9.";

export interface OpcionesValidacion {
  /**
   * Los vuelos anteriores a la v2 del esquema no tienen aterrizajes: al restaurar una copia o
   * importar un CSV antiguo, el campo puede quedar vacío. Si se escribe, siempre se valida.
   */
  aterrizajesOpcionales?: boolean;
}

export function validarFormulario(f: FormularioRegistro, hoy: string, opciones: OpcionesValidacion = {}): ResultadoValidacion {
  const errores: ErroresFormulario = {};
  const avisos: string[] = [];

  const fecha = f.fecha.trim();
  if (!fecha) errores.fecha = "Falta la fecha.";
  else if (!fechaValida(fecha)) errores.fecha = "Fecha no válida.";
  else if (fecha > hoy) errores.fecha = "La fecha no puede ser posterior a hoy.";

  if (!f.avion.trim()) errores.avion = "Falta el avión.";
  if (!f.matricula.trim()) errores.matricula = "Falta la matrícula.";

  const esVuelo = f.tipo === "vuelo";
  type CampoHora = "horaInicio" | "horaDespegue" | "horaAterrizaje" | "horaFin";
  const camposHora: CampoHora[] = esVuelo
    ? ["horaInicio", "horaDespegue", "horaAterrizaje", "horaFin"]
    : ["horaInicio", "horaFin"]; // un mantenimiento no tiene despegue ni aterrizaje
  const horas: Partial<Record<CampoHora, number | null>> = {};
  for (const campo of camposHora) {
    const texto = f[campo].trim();
    horas[campo] = horaAMinutos(texto);
    if (!texto) errores[campo] = "Falta la hora.";
    else if (horas[campo] === null) errores[campo] = "Hora no válida (usa HH:mm).";
  }

  const cuentahoras = {} as Record<"cuentahorasInicio" | "cuentahorasFin", number | null>;
  for (const campo of ["cuentahorasInicio", "cuentahorasFin"] as const) {
    const texto = f[campo].trim();
    cuentahoras[campo] = parsearConTope(texto, MAX_CUENTAHORAS_DEC);
    if (!texto) errores[campo] = "Falta el cuentahoras.";
    else if (cuentahoras[campo] === null) errores[campo] = MSG_CUENTAHORAS;
  }
  const ini = cuentahoras.cuentahorasInicio;
  const fin = cuentahoras.cuentahorasFin;
  if (ini !== null && fin !== null && fin < ini && !errores.cuentahorasFin) {
    errores.cuentahorasFin = "El cuentahoras final no puede ser menor que el inicial.";
  }

  if (esVuelo) {
    const texto = f.aterrizajes.trim();
    if (!texto) {
      if (!opciones.aterrizajesOpcionales) errores.aterrizajes = "Faltan los aterrizajes.";
    } else if (!/^\d+$/.test(texto) || Number(texto) < 1 || Number(texto) > MAX_ATERRIZAJES) {
      errores.aterrizajes = `Número entero de 1 a ${MAX_ATERRIZAJES}.`;
    }
  }

  if (esVuelo && f.repostadoL.trim() && parsearConTope(f.repostadoL, MAX_LITROS_DEC) === null) errores.repostadoL = MSG_LITROS;
  // El consumo es opcional: vacío es válido.
  if (f.consumidoL.trim() && parsearConTope(f.consumidoL, MAX_LITROS_DEC) === null) errores.consumidoL = MSG_LITROS;

  // E9: observaciones demasiado largas.
  if (f.observaciones.trim().length > MAX_OBSERVACIONES) {
    errores.observaciones = `Máximo ${MAX_OBSERVACIONES} caracteres.`;
  }

  // E9: tipo de vuelo y aeródromos (solo en un vuelo).
  if (esVuelo) {
    if (f.tipoVuelo && !TIPOS_VUELO.includes(f.tipoVuelo as TipoVuelo)) errores.tipoVuelo = "Elige un tipo de vuelo de la lista.";
    if (f.aerodromoSalida.trim().length > MAX_AERODROMO) errores.aerodromoSalida = `Máximo ${MAX_AERODROMO} caracteres.`;
    if (f.aerodromoLlegada.trim().length > MAX_AERODROMO) errores.aerodromoLlegada = `Máximo ${MAX_AERODROMO} caracteres.`;
  }

  // E3 (vuelo) o E4 (mantenimiento): orden de las horas, solo si todas son válidas.
  const { horaInicio, horaDespegue, horaAterrizaje, horaFin } = horas;
  if (horaInicio != null && horaFin != null) {
    const horaTexto = (m: number) => minutosAHora(m);
    let orden;
    if (esVuelo) {
      if (horaDespegue == null || horaAterrizaje == null) return { errores, avisos };
      orden = validar({
        ...vueloBase,
        horaInicio: horaTexto(horaInicio),
        horaDespegue: horaTexto(horaDespegue),
        horaAterrizaje: horaTexto(horaAterrizaje),
        horaFin: horaTexto(horaFin),
      }).find((e) => e.codigo === "E3");
    } else {
      orden = validar({ ...mantenimientoBase, horaInicio: horaTexto(horaInicio), horaFin: horaTexto(horaFin) }).find(
        (e) => e.codigo === "E4",
      );
    }
    if (orden) errores.horas = orden.mensaje;
    else if (ini !== null && fin !== null && !errores.cuentahorasFin) {
      const aviso = avisoA1(horaFin - horaInicio, fin - ini);
      if (aviso) avisos.push(aviso);
    }
  }
  return { errores, avisos };
}

// Vuelo de relleno para reutilizar `validar` solo en el orden de las horas.
const vueloBase: Vuelo = {
  id: "",
  tipo: "vuelo",
  fecha: "",
  avion: "",
  matricula: "",
  horaInicio: "00:00",
  horaDespegue: "00:00",
  horaAterrizaje: "00:00",
  horaFin: "00:00",
  cuentahorasInicio: 0,
  cuentahorasFin: 0,
  consumidoL: 0,
  creadoEn: "",
  actualizadoEn: "",
};

const mantenimientoBase: Mantenimiento = {
  id: "",
  tipo: "mantenimiento",
  fecha: "",
  avion: "",
  matricula: "",
  horaInicio: "00:00",
  horaFin: "00:01",
  cuentahorasInicio: 0,
  cuentahorasFin: 0,
  consumidoL: 0,
  creadoEn: "",
  actualizadoEn: "",
};

export interface CalculoVivo {
  bloque: string;
  vuelo: string;
  cuentahoras: string;
  consumo: string;
}

/** Los cuatro textos que se muestran bajo el formulario; "—" si aún no se pueden calcular. */
export function calculoVivo(f: FormularioRegistro): CalculoVivo {
  const diferencia = (a: string, b: string): number | null => {
    const x = horaAMinutos(a);
    const y = horaAMinutos(b);
    return x === null || y === null || y < x ? null : y - x;
  };
  const bloque = diferencia(f.horaInicio, f.horaFin);
  const vuelo = f.tipo === "vuelo" ? diferencia(f.horaDespegue, f.horaAterrizaje) : null; // un mantenimiento no tiene tiempo de vuelo
  const ini = parsearCuentahoras(f.cuentahorasInicio);
  const fin = parsearCuentahoras(f.cuentahorasFin);
  const dec = ini !== null && fin !== null && fin >= ini ? fin - ini : null;
  const litros = f.consumidoL.trim() ? parsearCuentahoras(f.consumidoL) : null;
  return {
    bloque: textoDuracion(bloque),
    vuelo: textoDuracion(vuelo),
    cuentahoras: dec === null ? "—" : textoCuentahoras(dec),
    consumo: textoConsumo(litros === null ? null : consumoDesde(litros, bloque)),
  };
}

type CampoHoraForm = "horaInicio" | "horaDespegue" | "horaAterrizaje" | "horaFin";

/** Horas que siguen a cada una en el orden del vuelo: encendido, despegue, aterrizaje, apagado. */
const HORAS_SIGUIENTES: Record<CampoHoraForm, CampoHoraForm[]> = {
  horaInicio: ["horaDespegue", "horaAterrizaje", "horaFin"],
  horaDespegue: ["horaAterrizaje", "horaFin"],
  horaAterrizaje: ["horaFin"],
  horaFin: [],
};

/**
 * Cambia una hora y la copia a las siguientes para ahorrar tecleo (encendido -> despegue,
 * aterrizaje y apagado; despegue -> aterrizaje y apagado; aterrizaje -> apagado).
 * Solo se copia donde la hora siguiente está vacía o aún vale lo mismo que la hora que
 * se cambia: lo que el usuario ya ajustó a mano no se pisa.
 */
export function cambiarHora(f: FormularioRegistro, campo: CampoHoraForm, valor: string): FormularioRegistro {
  const antes = f[campo];
  const nuevo: FormularioRegistro = { ...f, [campo]: valor };
  for (const siguiente of HORAS_SIGUIENTES[campo]) {
    if (f[siguiente] === "" || f[siguiente] === antes) nuevo[siguiente] = valor;
  }
  return nuevo;
}

/**
 * Cuentahoras final propuesto: el inicial + el tiempo de bloque (apagado - encendido), con
 * 0,1 h = 6 min y redondeo a la décima más cercana. null si faltan datos o la hora final es
 * anterior a la inicial.
 */
export function cuentahorasFinSugerido(f: FormularioRegistro): string | null {
  const ini = parsearConTope(f.cuentahorasInicio, MAX_CUENTAHORAS_DEC);
  const a = horaAMinutos(f.horaInicio);
  const b = horaAMinutos(f.horaFin);
  if (ini === null || a === null || b === null || b < a) return null;
  return formatearCuentahoras(ini + Math.round((b - a) / 6));
}

/** Rellena el formulario con un registro guardado, para editarlo. */
export function formularioDesdeRegistro(r: Registro): FormularioRegistro {
  const litros = (valor: number) => formatearCuentahoras(aDecimas(valor));
  const comun = {
    fecha: r.fecha,
    avion: r.avion,
    matricula: r.matricula,
    horaInicio: r.horaInicio,
    cuentahorasInicio: cuentahorasATexto(r.cuentahorasInicio),
    horaFin: r.horaFin,
    cuentahorasFin: cuentahorasATexto(r.cuentahorasFin),
    consumidoL: r.consumidoL === undefined ? "" : litros(r.consumidoL),
    observaciones: r.observaciones ?? "",
  };
  if (r.tipo === "mantenimiento") {
    return {
      ...comun,
      tipo: "mantenimiento",
      horaDespegue: "",
      horaAterrizaje: "",
      aterrizajes: "",
      repostadoL: "",
      tipoVuelo: "",
      aerodromoSalida: "",
      aerodromoLlegada: "",
    };
  }
  return {
    ...comun,
    tipo: "vuelo",
    horaDespegue: r.horaDespegue,
    horaAterrizaje: r.horaAterrizaje,
    aterrizajes: r.aterrizajes === undefined ? "" : String(r.aterrizajes),
    repostadoL: r.repostadoL === undefined ? "" : litros(r.repostadoL),
    tipoVuelo: r.tipoVuelo ?? "",
    aerodromoSalida: r.aerodromoSalida ?? "",
    aerodromoLlegada: r.aerodromoLlegada ?? "",
  };
}

/**
 * Construye el registro a guardar. Solo debe llamarse sin errores de validación.
 * Al editar se pasa `creadoEn` original: no cambia nunca; `actualizadoEn` sí.
 */
export function construirRegistro(f: FormularioRegistro, id: string, ahora: string, creadoEn: string = ahora): Registro {
  const hora = (texto: string): string => {
    const m = horaAMinutos(texto);
    if (m === null) throw new Error(`Hora no válida: "${texto}"`);
    return minutosAHora(m);
  };
  const numero = (texto: string): number => {
    const dec = parsearCuentahoras(texto);
    if (dec === null) throw new Error(`Número no válido: "${texto}"`);
    return dec / 10;
  };
  const comun = {
    id,
    fecha: f.fecha.trim(),
    avion: f.avion.trim(),
    matricula: f.matricula.trim().toUpperCase(),
    horaInicio: hora(f.horaInicio),
    cuentahorasInicio: numero(f.cuentahorasInicio),
    horaFin: hora(f.horaFin),
    cuentahorasFin: numero(f.cuentahorasFin),
    creadoEn,
    actualizadoEn: ahora,
  };
  const observaciones = f.observaciones.trim();
  const conConsumo = f.consumidoL.trim() ? { consumidoL: numero(f.consumidoL) } : {};
  if (f.tipo === "mantenimiento") {
    const mant: Mantenimiento = { ...comun, ...conConsumo, tipo: "mantenimiento" };
    if (observaciones) mant.observaciones = observaciones;
    return mant;
  }
  const vuelo: Vuelo = {
    ...comun,
    ...conConsumo,
    tipo: "vuelo",
    horaDespegue: hora(f.horaDespegue),
    horaAterrizaje: hora(f.horaAterrizaje),
  };
  if (f.aterrizajes.trim()) vuelo.aterrizajes = Number(f.aterrizajes.trim());
  if (f.repostadoL.trim()) vuelo.repostadoL = numero(f.repostadoL);
  if (f.tipoVuelo) vuelo.tipoVuelo = f.tipoVuelo as TipoVuelo;
  if (f.aerodromoSalida.trim()) vuelo.aerodromoSalida = f.aerodromoSalida.trim();
  if (f.aerodromoLlegada.trim()) vuelo.aerodromoLlegada = f.aerodromoLlegada.trim();
  if (observaciones) vuelo.observaciones = observaciones;
  return vuelo;
}
