// Importación de CSV (SPEC 7.4): lectura del archivo, validación todo o nada y
// detección de duplicados por contenido. Solo se acepta el formato de 7.1.
// Todo puro: la fecha de hoy, los id nuevos y la hora actual entran como parámetros.
import { MAX_AERODROMO, TIPOS_VUELO, type AvionCatalogo } from "./copia";
import {
  construirRegistro,
  validarFormulario,
  type FormularioRegistro,
} from "./formulario";
import { horaAMinutos, minutosAHora } from "./tiempo";
import type { Registro, TipoVuelo, Vuelo } from "./tipos";

export const COLUMNAS_OBLIGATORIAS = [
  "tipo",
  "fecha",
  "avion",
  "matricula",
  "hora_inicio",
  "cuentahoras_inicio",
  "hora_despegue",
  "hora_aterrizaje",
  "hora_fin",
  "cuentahoras_fin",
  "consumido_l",
] as const;

export interface ErrorImportacion {
  /** Línea del archivo (la cabecera es la 1). */
  linea: number;
  columna: string;
  motivo: string;
}

/** Campos del vuelo que el formulario no maneja pero el CSV sí. */
export interface DetallesVuelo {
  tipoVuelo?: TipoVuelo;
  aerodromoSalida?: string;
  aerodromoLlegada?: string;
}

/** Una fila ya validada, lista para convertirse en registro. */
export interface BorradorFila {
  linea: number;
  formulario: FormularioRegistro;
  detalles: DetallesVuelo;
}

export type ResultadoLectura =
  | { ok: true; borradores: BorradorFila[] }
  | { ok: false; errores: ErrorImportacion[] };

interface FilaCsv {
  linea: number;
  celdas: string[];
}

/** Separa el texto en filas y celdas: ";" como separador, comillas dobles, CRLF o LF, BOM opcional. */
function leerFilas(
  texto: string,
): { filas: FilaCsv[] } | { error: ErrorImportacion } {
  const t = texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto;
  const filas: FilaCsv[] = [];
  let celdas: string[] = [];
  let celda = "";
  let enComillas = false;
  let linea = 1;
  let lineaInicio = 1;

  const cerrarFila = () => {
    celdas.push(celda);
    if (celdas.some((c) => c.trim() !== ""))
      filas.push({ linea: lineaInicio, celdas });
    celdas = [];
    celda = "";
  };

  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (c === "\r" && t[i + 1] === "\n") continue; // CRLF: se cuenta con el LF
    if (enComillas) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          celda += '"';
          i++;
        } else {
          enComillas = false;
        }
      } else {
        if (c === "\n") linea++;
        celda += c;
      }
    } else if (c === '"' && celda === "") {
      enComillas = true;
    } else if (c === ";") {
      celdas.push(celda);
      celda = "";
    } else if (c === "\n") {
      cerrarFila();
      linea++;
      lineaInicio = linea;
    } else {
      celda += c;
    }
  }
  if (enComillas)
    return {
      error: {
        linea: lineaInicio,
        columna: "—",
        motivo: "Comillas sin cerrar.",
      },
    };
  if (celda !== "" || celdas.length > 0) cerrarFila();
  return { filas };
}

/** "14/03/2026" -> "2026-03-14"; "2026-03-14" se queda igual; lo demás se devuelve tal cual (lo rechaza la validación). */
export function normalizarFecha(texto: string): string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto);
  return m
    ? `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`
    : texto;
}

/** Campo del formulario -> nombre de la columna del CSV, para los mensajes de error. */
const COLUMNA_DE: Record<string, string> = {
  tipo: "tipo",
  fecha: "fecha",
  avion: "avion",
  matricula: "matricula",
  horaInicio: "hora_inicio",
  cuentahorasInicio: "cuentahoras_inicio",
  horaDespegue: "hora_despegue",
  horaAterrizaje: "hora_aterrizaje",
  horaFin: "hora_fin",
  cuentahorasFin: "cuentahoras_fin",
  repostadoL: "repostado_l",
  consumidoL: "consumido_l",
  observaciones: "observaciones",
  horas: "horas",
};

/**
 * Lee el CSV completo. Las columnas se identifican por el nombre de la cabecera, en cualquier
 * orden; las desconocidas y las calculadas se ignoran. Si alguna fila tiene errores, no se
 * devuelve ninguna (todo o nada) y se listan todos con línea, columna y motivo.
 */
export function leerCsv(texto: string, hoy: string): ResultadoLectura {
  const leido = leerFilas(texto);
  if ("error" in leido) return { ok: false, errores: [leido.error] };
  const { filas } = leido;
  const cabecera = filas[0];
  if (!cabecera)
    return {
      ok: false,
      errores: [{ linea: 1, columna: "—", motivo: "El archivo está vacío." }],
    };

  const indice = new Map<string, number>();
  cabecera.celdas.forEach((nombre, i) => {
    const n = nombre.trim().toLowerCase();
    if (n && !indice.has(n)) indice.set(n, i);
  });
  const faltan = COLUMNAS_OBLIGATORIAS.filter((c) => !indice.has(c));
  if (faltan.length > 0) {
    return {
      ok: false,
      errores: faltan.map((columna) => ({
        linea: 1,
        columna,
        motivo: "Falta la columna obligatoria.",
      })),
    };
  }

  const errores: ErrorImportacion[] = [];
  const borradores: BorradorFila[] = [];
  for (const fila of filas.slice(1)) {
    const celda = (nombre: string): string => {
      const i = indice.get(nombre);
      return i === undefined ? "" : (fila.celdas[i] ?? "").trim();
    };
    const error = (columna: string, motivo: string) =>
      errores.push({ linea: fila.linea, columna, motivo });

    const tipo = celda("tipo").toLowerCase();
    if (tipo !== "vuelo" && tipo !== "mantenimiento") {
      error("tipo", 'Debe ser "vuelo" o "mantenimiento".');
      continue;
    }
    const formulario: FormularioRegistro = {
      tipo,
      fecha: normalizarFecha(celda("fecha")),
      avion: celda("avion"),
      matricula: celda("matricula"),
      horaInicio: celda("hora_inicio"),
      cuentahorasInicio: celda("cuentahoras_inicio"),
      horaDespegue: celda("hora_despegue"),
      horaAterrizaje: celda("hora_aterrizaje"),
      horaFin: celda("hora_fin"),
      cuentahorasFin: celda("cuentahoras_fin"),
      repostadoL: celda("repostado_l"),
      consumidoL: celda("consumido_l"),
      observaciones: celda("observaciones"),
    };

    const antes = errores.length;
    for (const [campo, motivo] of Object.entries(
      validarFormulario(formulario, hoy).errores,
    )) {
      error(COLUMNA_DE[campo] ?? campo, motivo);
    }

    // E9 en los campos que solo existen en el CSV (el formulario no los maneja).
    const detalles: DetallesVuelo = {};
    if (tipo === "vuelo") {
      const tipoVuelo = celda("tipo_vuelo").toLowerCase();
      if (tipoVuelo) {
        if (TIPOS_VUELO.includes(tipoVuelo as TipoVuelo))
          detalles.tipoVuelo = tipoVuelo as TipoVuelo;
        else error("tipo_vuelo", `Debe ser uno de: ${TIPOS_VUELO.join(", ")}.`);
      }
      for (const [columna, campo] of [
        ["aerodromo_salida", "aerodromoSalida"],
        ["aerodromo_llegada", "aerodromoLlegada"],
      ] as const) {
        const valor = celda(columna);
        if (valor.length > MAX_AERODROMO)
          error(columna, `Máximo ${MAX_AERODROMO} caracteres.`);
        else if (valor) detalles[campo] = valor;
      }
    }
    if (errores.length === antes)
      borradores.push({ linea: fila.linea, formulario, detalles });
  }

  return errores.length > 0 ? { ok: false, errores } : { ok: true, borradores };
}

/** Clave de duplicado por contenido: tipo, fecha, matrícula, hora de inicio y hora de fin. */
export function claveDuplicado(
  tipo: string,
  fecha: string,
  matricula: string,
  horaInicio: string,
  horaFin: string,
): string {
  const hora = (h: string) => {
    const m = horaAMinutos(h);
    return m === null ? h : minutosAHora(m);
  };
  return [
    tipo,
    fecha,
    matricula.trim().toUpperCase(),
    hora(horaInicio),
    hora(horaFin),
  ].join("|");
}

export interface ResultadoImportacion {
  nuevos: Registro[];
  /** Filas omitidas por duplicadas (de un registro existente o de una fila anterior del archivo). */
  omitidos: number;
  /** Matrículas que no estaban en el catálogo. */
  avionesNuevos: AvionCatalogo[];
}

/**
 * Convierte las filas en registros nuevos: cada uno recibe un id nuevo y las marcas de tiempo
 * del momento de la importación. Los duplicados se omiten y no se modifica ningún registro existente.
 */
export function prepararImportacion(
  borradores: BorradorFila[],
  existentes: Registro[],
  matriculasExistentes: Set<string>,
  nuevoId: () => string,
  ahora: string,
): ResultadoImportacion {
  const vistas = new Set(
    existentes.map((r) =>
      claveDuplicado(r.tipo, r.fecha, r.matricula, r.horaInicio, r.horaFin),
    ),
  );
  const nuevos: Registro[] = [];
  let omitidos = 0;

  for (const b of borradores) {
    const f = b.formulario;
    const clave = claveDuplicado(
      f.tipo,
      f.fecha,
      f.matricula,
      f.horaInicio,
      f.horaFin,
    );
    if (vistas.has(clave)) {
      omitidos += 1;
      continue;
    }
    vistas.add(clave);
    const registro = construirRegistro(f, nuevoId(), ahora);
    if (registro.tipo === "vuelo")
      Object.assign(registro satisfies Vuelo, b.detalles);
    nuevos.push(registro);
  }

  const matriculas = new Set(matriculasExistentes);
  const avionesNuevos: AvionCatalogo[] = [];
  for (const r of nuevos) {
    if (!matriculas.has(r.matricula)) {
      matriculas.add(r.matricula);
      avionesNuevos.push({ avion: r.avion, matricula: r.matricula });
    }
  }
  return { nuevos, omitidos, avionesNuevos };
}
