// Copia de seguridad en JSON (SPEC 3.3 y 7.2 a 7.3): crear, validar y fusionar.
// Todo puro: la fecha de hoy y la de exportación entran como parámetros.
import { validarFormulario, type FormularioRegistro } from "./formulario";
import { normalizarCampoBase, normalizarMatricula } from "./catalogo";
import { horaAMinutos, minutosAHora } from "./tiempo";
import { MAX_AERODROMO, TIPOS_VUELO } from "./tipos";
import type { Mantenimiento, Registro, TipoVuelo, Vuelo } from "./tipos";

export { MAX_AERODROMO, TIPOS_VUELO };

/** Versión del esquema de datos. Debe coincidir con la versión de Dexie (la 2 añade `aterrizajes`). */
export const VERSION_COPIA = 2;

export interface AvionCatalogo {
  avion: string;
  matricula: string;
}

export interface CopiaJson {
  app: "bitacora";
  version: number;
  exportadoEn: string;
  aviones: AvionCatalogo[];
  registros: Registro[];
  /** Campo base de Ajustes. Opcional: las copias anteriores no lo llevan (la versión sigue siendo 1). */
  campoBase?: string;
}

export function crearCopia(
  registros: Registro[],
  aviones: AvionCatalogo[],
  exportadoEn: string,
  campoBase = "",
): CopiaJson {
  return {
    app: "bitacora",
    version: VERSION_COPIA,
    exportadoEn,
    aviones,
    registros,
    ...(campoBase ? { campoBase } : {}),
  };
}

export type ResultadoCopia =
  { ok: true; copia: CopiaJson } | { ok: false; errores: string[] };

type Objeto = Record<string, unknown>;
const esObjeto = (x: unknown): x is Objeto =>
  typeof x === "object" && x !== null && !Array.isArray(x);

/**
 * Comprueba que el archivo es una copia de Bitácora de una versión conocida. La versión 2
 * solo añade `aterrizajes` (opcional), así que una copia v1 se lee tal cual: sus vuelos
 * quedan sin ese dato. Cuando cambie más el esquema se añadirá aquí cada paso de migración.
 */
export function migrarCopia(
  datos: unknown,
): { ok: true; datos: Objeto } | { ok: false; error: string } {
  if (!esObjeto(datos) || datos.app !== "bitacora") {
    return { ok: false, error: "El archivo no es una copia de Bitácora." };
  }
  const version = datos.version;
  if (
    typeof version !== "number" ||
    !Number.isInteger(version) ||
    version < 1
  ) {
    return { ok: false, error: "La copia no indica una versión válida." };
  }
  if (version > VERSION_COPIA) {
    return {
      ok: false,
      error: `La copia es de una versión más nueva (${version}). Actualiza la aplicación.`,
    };
  }
  return { ok: true, datos };
}

/** El registro como texto de formulario, sin redondear: así se detectan más de 1 decimal o negativos (E6). */
function comoFormulario(r: Registro): FormularioRegistro {
  const n = (v: number | undefined): string =>
    v === undefined ? "" : String(v).replace(".", ",");
  return {
    tipo: r.tipo,
    fecha: r.fecha,
    avion: r.avion,
    matricula: r.matricula,
    horaInicio: r.horaInicio,
    cuentahorasInicio: n(r.cuentahorasInicio),
    horaDespegue: r.tipo === "vuelo" ? r.horaDespegue : "",
    horaAterrizaje: r.tipo === "vuelo" ? r.horaAterrizaje : "",
    horaFin: r.horaFin,
    cuentahorasFin: n(r.cuentahorasFin),
    aterrizajes: r.tipo === "vuelo" ? n(r.aterrizajes) : "",
    repostadoL: r.tipo === "vuelo" ? n(r.repostadoL) : "",
    consumidoL: n(r.consumidoL),
    tipoVuelo: r.tipo === "vuelo" ? (r.tipoVuelo ?? "") : "",
    aerodromoSalida: r.tipo === "vuelo" ? (r.aerodromoSalida ?? "") : "",
    aerodromoLlegada: r.tipo === "vuelo" ? (r.aerodromoLlegada ?? "") : "",
    observaciones: r.observaciones ?? "",
  };
}

/** "9:00" -> "09:00". Si no es una hora válida se deja tal cual y la validación la rechaza. */
function normalizarHora(texto: string): string {
  const m = horaAMinutos(texto.trim());
  return m === null ? texto : minutosAHora(m);
}

/**
 * Deja un registro restaurado como los que guarda la app: horas HH:mm, matrícula en
 * mayúsculas y sin espacios, fecha sin espacios. Así el orden por texto y el filtro por
 * matrícula funcionan igual con datos de una copia hecha a mano.
 */
function normalizarRegistro(r: Registro): Registro {
  const comun = {
    ...r,
    fecha: r.fecha.trim(),
    avion: r.avion.trim(),
    matricula: normalizarMatricula(r.matricula),
    horaInicio: normalizarHora(r.horaInicio),
    horaFin: normalizarHora(r.horaFin),
  };
  if (r.tipo === "mantenimiento") return comun as Registro;
  return {
    ...comun,
    horaDespegue: normalizarHora(r.horaDespegue),
    horaAterrizaje: normalizarHora(r.horaAterrizaje),
  } as Registro;
}

/** Lee un registro de un JSON desconocido: solo los campos conocidos, o los errores de forma. */
function leerRegistro(
  x: unknown,
): { registro: Registro } | { errores: string[] } {
  if (!esObjeto(x)) return { errores: ["no es un objeto"] };
  const errores: string[] = [];

  const texto = (campo: string, obligatorio: boolean): string | undefined => {
    const v = x[campo];
    if (v === undefined || v === null) {
      if (obligatorio) errores.push(`${campo}: falta`);
      return undefined;
    }
    if (typeof v !== "string") {
      errores.push(`${campo}: debe ser texto`);
      return undefined;
    }
    return v;
  };
  const numero = (campo: string, obligatorio: boolean): number | undefined => {
    const v = x[campo];
    if (v === undefined || v === null) {
      if (obligatorio) errores.push(`${campo}: falta`);
      return undefined;
    }
    if (typeof v !== "number" || !Number.isFinite(v)) {
      errores.push(`${campo}: debe ser un número`);
      return undefined;
    }
    return v;
  };

  const tipo = x.tipo;
  if (tipo !== "vuelo" && tipo !== "mantenimiento") {
    return { errores: ['tipo: debe ser "vuelo" o "mantenimiento"'] };
  }

  const id = texto("id", true);
  const fecha = texto("fecha", true);
  const avion = texto("avion", true);
  const matricula = texto("matricula", true);
  const horaInicio = texto("horaInicio", true);
  const horaFin = texto("horaFin", true);
  const cuentahorasInicio = numero("cuentahorasInicio", true);
  const cuentahorasFin = numero("cuentahorasFin", true);
  const consumidoL = numero("consumidoL", false);
  const creadoEn = texto("creadoEn", true);
  const actualizadoEn = texto("actualizadoEn", true);
  const observaciones = texto("observaciones", false);
  if (id !== undefined && id.trim() === "") errores.push("id: está vacío");

  const extra: Partial<Vuelo> = {};
  let horaDespegue: string | undefined;
  let horaAterrizaje: string | undefined;
  if (tipo === "vuelo") {
    horaDespegue = texto("horaDespegue", true);
    horaAterrizaje = texto("horaAterrizaje", true);
    const aterrizajes = numero("aterrizajes", false);
    const repostadoL = numero("repostadoL", false);
    const tipoVuelo = texto("tipoVuelo", false);
    const salida = texto("aerodromoSalida", false);
    const llegada = texto("aerodromoLlegada", false);
    if (
      tipoVuelo !== undefined &&
      !TIPOS_VUELO.includes(tipoVuelo as TipoVuelo)
    ) {
      errores.push(`tipoVuelo: debe ser uno de ${TIPOS_VUELO.join(", ")}`);
    }
    if (salida !== undefined && salida.length > MAX_AERODROMO) {
      errores.push(`aerodromoSalida: máximo ${MAX_AERODROMO} caracteres`);
    }
    if (llegada !== undefined && llegada.length > MAX_AERODROMO) {
      errores.push(`aerodromoLlegada: máximo ${MAX_AERODROMO} caracteres`);
    }
    if (aterrizajes !== undefined) extra.aterrizajes = aterrizajes;
    if (repostadoL !== undefined) extra.repostadoL = repostadoL;
    if (tipoVuelo !== undefined) extra.tipoVuelo = tipoVuelo as TipoVuelo;
    if (salida !== undefined) extra.aerodromoSalida = salida;
    if (llegada !== undefined) extra.aerodromoLlegada = llegada;
  }
  if (errores.length > 0) return { errores };

  const comun = {
    id: id!,
    fecha: fecha!,
    avion: avion!,
    matricula: matricula!,
    horaInicio: horaInicio!,
    horaFin: horaFin!,
    cuentahorasInicio: cuentahorasInicio!,
    cuentahorasFin: cuentahorasFin!,
    ...(consumidoL !== undefined ? { consumidoL } : {}),
    creadoEn: creadoEn!,
    actualizadoEn: actualizadoEn!,
    ...(observaciones !== undefined ? { observaciones } : {}),
  };
  if (tipo === "mantenimiento") {
    const m: Mantenimiento = { ...comun, tipo };
    return { registro: m };
  }
  const v: Vuelo = {
    ...comun,
    tipo,
    horaDespegue: horaDespegue!,
    horaAterrizaje: horaAterrizaje!,
    ...extra,
  };
  return { registro: v };
}

/**
 * Valida la copia entera (todo o nada). Cada registro pasa las reglas E1 a E9 de su tipo;
 * los errores indican el número de registro (desde 1), su id y el motivo.
 */
export function validarCopia(datos: unknown, hoy: string): ResultadoCopia {
  const migrada = migrarCopia(datos);
  if (!migrada.ok) return { ok: false, errores: [migrada.error] };
  const d = migrada.datos;
  if (!Array.isArray(d.registros) || !Array.isArray(d.aviones)) {
    return {
      ok: false,
      errores: ["El archivo no tiene las listas «registros» y «aviones»."],
    };
  }

  const errores: string[] = [];
  let campoBase = "";
  if (d.campoBase !== undefined && d.campoBase !== null) {
    const base = typeof d.campoBase === "string" ? normalizarCampoBase(d.campoBase) : null;
    if (base === null) errores.push("campoBase: debe ser texto");
    else if (!base.ok) errores.push(`campoBase: ${base.error}`);
    else campoBase = base.valor;
  }
  const aviones: AvionCatalogo[] = [];
  d.aviones.forEach((a: unknown, i: number) => {
    if (
      esObjeto(a) &&
      typeof a.avion === "string" &&
      typeof a.matricula === "string" &&
      a.avion.trim() &&
      a.matricula.trim()
    ) {
      aviones.push({
        avion: a.avion.trim(),
        matricula: normalizarMatricula(a.matricula),
      });
    } else {
      errores.push(
        `Avión ${i + 1}: debe tener «avion» y «matricula» con texto.`,
      );
    }
  });

  const registros: Registro[] = [];
  d.registros.forEach((x: unknown, i: number) => {
    const etiqueta = `Registro ${i + 1}${esObjeto(x) && typeof x.id === "string" ? ` (${x.id})` : ""}`;
    const leido = leerRegistro(x);
    if ("registro" in leido) leido.registro = normalizarRegistro(leido.registro);
    if ("errores" in leido) {
      for (const e of leido.errores) errores.push(`${etiqueta}: ${e}`);
      return;
    }
    const { errores: porCampo } = validarFormulario(
      comoFormulario(leido.registro),
      hoy,
      { aterrizajesOpcionales: true },
    );
    for (const [campo, mensaje] of Object.entries(porCampo))
      errores.push(`${etiqueta}: ${campo}: ${mensaje}`);
    if (Object.keys(porCampo).length === 0) registros.push(leido.registro);
  });

  if (errores.length > 0) return { ok: false, errores };
  return {
    ok: true,
    copia: {
      app: "bitacora",
      version: VERSION_COPIA,
      exportadoEn: String(d.exportadoEn ?? ""),
      aviones,
      registros,
      ...(campoBase ? { campoBase } : {}),
    },
  };
}

export interface ResultadoFusion {
  /** Registros que no existían (por id). */
  nuevos: Registro[];
  /** Registros omitidos: su id ya existía en la base o estaba repetido en el archivo. */
  omitidos: number;
  /** Aviones del archivo que no estaban en el catálogo (por matrícula). */
  avionesNuevos: AvionCatalogo[];
}

/** Fusionar: se añaden los registros con id nuevo y se omiten los existentes; no se modifica nada. */
export function fusionar(
  copia: CopiaJson,
  idsExistentes: Set<string>,
  matriculasExistentes: Set<string>,
): ResultadoFusion {
  const vistos = new Set(idsExistentes);
  const nuevos: Registro[] = [];
  let omitidos = 0;
  for (const r of copia.registros) {
    if (vistos.has(r.id)) {
      omitidos += 1;
    } else {
      vistos.add(r.id);
      nuevos.push(r);
    }
  }
  const matriculas = new Set(matriculasExistentes);
  const avionesNuevos: AvionCatalogo[] = [];
  for (const a of copia.aviones) {
    if (!matriculas.has(a.matricula)) {
      matriculas.add(a.matricula);
      avionesNuevos.push(a);
    }
  }
  return { nuevos, omitidos, avionesNuevos };
}
