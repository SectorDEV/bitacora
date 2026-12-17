// Lógica pura del formulario "Nuevo vuelo": recibe lo que el usuario ha escrito
// (todo texto), valida en vivo y calcula los tiempos. La interfaz solo pinta.
// La fecha de hoy entra como parámetro (E7): el dominio no usa `Date`.
import { aDecimas, formatearCuentahoras, parsearCuentahoras } from "./cuentahoras";
import { consumoDesde } from "./calculos";
import { textoConsumo, textoCuentahoras, textoDuracion } from "./formato";
import { horaAMinutos, minutosAHora } from "./tiempo";
import type { Vuelo } from "./tipos";
import { avisoA1, validar } from "./validacion";

/** Lo escrito en cada campo, tal cual (texto). */
export interface FormularioVuelo {
  fecha: string; // AAAA-MM-DD
  avion: string;
  matricula: string;
  horaInicio: string;
  cuentahorasInicio: string;
  horaDespegue: string;
  horaAterrizaje: string;
  horaFin: string;
  cuentahorasFin: string;
  repostadoL: string;
  consumidoL: string;
}

/** "horas" agrupa el error E3 (orden de las cuatro horas). */
export type CampoFormulario = keyof FormularioVuelo | "horas";
export type ErroresFormulario = Partial<Record<CampoFormulario, string>>;

export interface ResultadoValidacion {
  errores: ErroresFormulario;
  avisos: string[];
}

export function formularioVacio(hoy: string): FormularioVuelo {
  return {
    fecha: hoy,
    avion: "",
    matricula: "",
    horaInicio: "",
    cuentahorasInicio: "",
    horaDespegue: "",
    horaAterrizaje: "",
    horaFin: "",
    cuentahorasFin: "",
    repostadoL: "",
    consumidoL: "",
  };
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

const MSG_NUMERO = "Número sin negativos y con un decimal como máximo (ej. 1234,5).";

export function validarFormulario(f: FormularioVuelo, hoy: string): ResultadoValidacion {
  const errores: ErroresFormulario = {};
  const avisos: string[] = [];

  const fecha = f.fecha.trim();
  if (!fecha) errores.fecha = "Falta la fecha.";
  else if (!fechaValida(fecha)) errores.fecha = "Fecha no válida.";
  else if (fecha > hoy) errores.fecha = "La fecha no puede ser posterior a hoy.";

  if (!f.avion.trim()) errores.avion = "Falta el avión.";
  if (!f.matricula.trim()) errores.matricula = "Falta la matrícula.";

  const horas = {} as Record<"horaInicio" | "horaDespegue" | "horaAterrizaje" | "horaFin", number | null>;
  for (const campo of ["horaInicio", "horaDespegue", "horaAterrizaje", "horaFin"] as const) {
    const texto = f[campo].trim();
    horas[campo] = horaAMinutos(texto);
    if (!texto) errores[campo] = "Falta la hora.";
    else if (horas[campo] === null) errores[campo] = "Hora no válida (usa HH:mm).";
  }

  const cuentahoras = {} as Record<"cuentahorasInicio" | "cuentahorasFin", number | null>;
  for (const campo of ["cuentahorasInicio", "cuentahorasFin"] as const) {
    const texto = f[campo].trim();
    cuentahoras[campo] = parsearCuentahoras(texto);
    if (!texto) errores[campo] = "Falta el cuentahoras.";
    else if (cuentahoras[campo] === null) errores[campo] = MSG_NUMERO;
  }
  const ini = cuentahoras.cuentahorasInicio;
  const fin = cuentahoras.cuentahorasFin;
  if (ini !== null && fin !== null && fin < ini && !errores.cuentahorasFin) {
    errores.cuentahorasFin = "El cuentahoras final no puede ser menor que el inicial.";
  }

  if (f.repostadoL.trim() && parsearCuentahoras(f.repostadoL) === null) errores.repostadoL = MSG_NUMERO;
  if (!f.consumidoL.trim()) errores.consumidoL = "Falta el consumo.";
  else if (parsearCuentahoras(f.consumidoL) === null) errores.consumidoL = MSG_NUMERO;

  // E3: orden de las cuatro horas (solo si todas son válidas).
  const { horaInicio, horaDespegue, horaAterrizaje, horaFin } = horas;
  if (horaInicio !== null && horaDespegue !== null && horaAterrizaje !== null && horaFin !== null) {
    const orden = validar({
      ...vueloBase,
      horaInicio: minutosAHora(horaInicio),
      horaDespegue: minutosAHora(horaDespegue),
      horaAterrizaje: minutosAHora(horaAterrizaje),
      horaFin: minutosAHora(horaFin),
    }).find((e) => e.codigo === "E3");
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

export interface CalculoVivo {
  bloque: string;
  vuelo: string;
  cuentahoras: string;
  consumo: string;
}

/** Los cuatro textos que se muestran bajo el formulario; "—" si aún no se pueden calcular. */
export function calculoVivo(f: FormularioVuelo): CalculoVivo {
  const diferencia = (a: string, b: string): number | null => {
    const x = horaAMinutos(a);
    const y = horaAMinutos(b);
    return x === null || y === null || y < x ? null : y - x;
  };
  const bloque = diferencia(f.horaInicio, f.horaFin);
  const vuelo = diferencia(f.horaDespegue, f.horaAterrizaje);
  const ini = parsearCuentahoras(f.cuentahorasInicio);
  const fin = parsearCuentahoras(f.cuentahorasFin);
  const dec = ini !== null && fin !== null && fin >= ini ? fin - ini : null;
  const litros = parsearCuentahoras(f.consumidoL);
  return {
    bloque: textoDuracion(bloque),
    vuelo: textoDuracion(vuelo),
    cuentahoras: dec === null ? "—" : textoCuentahoras(dec),
    consumo: textoConsumo(litros === null ? null : consumoDesde(litros, bloque)),
  };
}

/** Rellena el formulario con un vuelo guardado, para editarlo. */
export function formularioDesdeVuelo(v: Vuelo): FormularioVuelo {
  const litros = (valor: number) => formatearCuentahoras(aDecimas(valor));
  return {
    fecha: v.fecha,
    avion: v.avion,
    matricula: v.matricula,
    horaInicio: v.horaInicio,
    cuentahorasInicio: cuentahorasATexto(v.cuentahorasInicio),
    horaDespegue: v.horaDespegue,
    horaAterrizaje: v.horaAterrizaje,
    horaFin: v.horaFin,
    cuentahorasFin: cuentahorasATexto(v.cuentahorasFin),
    repostadoL: v.repostadoL === undefined ? "" : litros(v.repostadoL),
    consumidoL: litros(v.consumidoL),
  };
}

/**
 * Construye el registro a guardar. Solo debe llamarse sin errores de validación.
 * Al editar se pasa `creadoEn` original: no cambia nunca; `actualizadoEn` sí.
 */
export function construirVuelo(f: FormularioVuelo, id: string, ahora: string, creadoEn: string = ahora): Vuelo {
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
  const vuelo: Vuelo = {
    id,
    tipo: "vuelo",
    fecha: f.fecha.trim(),
    avion: f.avion.trim(),
    matricula: f.matricula.trim().toUpperCase(),
    horaInicio: hora(f.horaInicio),
    cuentahorasInicio: numero(f.cuentahorasInicio),
    horaDespegue: hora(f.horaDespegue),
    horaAterrizaje: hora(f.horaAterrizaje),
    horaFin: hora(f.horaFin),
    cuentahorasFin: numero(f.cuentahorasFin),
    consumidoL: numero(f.consumidoL),
    creadoEn,
    actualizadoEn: ahora,
  };
  if (f.repostadoL.trim()) vuelo.repostadoL = numero(f.repostadoL);
  return vuelo;
}

