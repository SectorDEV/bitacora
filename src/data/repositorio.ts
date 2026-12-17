// Operaciones de lectura y escritura sobre la base. Sin lógica de cálculo:
// eso vive en src/domain/.
import type { BitacoraDB, Avion } from "./db";
import { fusionar, type CopiaJson } from "../domain/copia";
import { prepararImportacion, type BorradorFila } from "../domain/importacion";
import type { Registro } from "../domain/tipos";

const CLAVE_ULTIMO_AVION = "ultimoAvion";

/**
 * Guarda un registro, añade su avión al catálogo si es nuevo (por matrícula) y
 * recuerda el último avión usado. Todo en una sola transacción: o entra todo o nada.
 */
export async function guardarRegistro(
  db: BitacoraDB,
  reg: Registro,
): Promise<void> {
  await db.transaction("rw", db.registros, db.aviones, db.meta, async () => {
    await db.registros.put(reg);
    await db.aviones.put({ matricula: reg.matricula, avion: reg.avion });
    await db.meta.put({ clave: CLAVE_ULTIMO_AVION, valor: reg.matricula });
  });
}

/** Catálogo de aviones, por matrícula. */
export function listarAviones(db: BitacoraDB): Promise<Avion[]> {
  return db.aviones.orderBy("matricula").toArray();
}

/** Último avión utilizado (el que se muestra por defecto), si sigue en el catálogo. */
export async function ultimoAvion(db: BitacoraDB): Promise<Avion | undefined> {
  const meta = await db.meta.get(CLAVE_ULTIMO_AVION);
  return meta ? db.aviones.get(meta.valor) : undefined;
}

/**
 * Registro más reciente de una matrícula, de cualquier tipo (por fecha y luego hora
 * de inicio). Su cuentahoras final es la propuesta de inicio del siguiente registro:
 * el cuentahoras avanza con los vuelos y con los mantenimientos.
 */
export async function ultimoRegistro(
  db: BitacoraDB,
  matricula: string,
): Promise<Registro | undefined> {
  const registros = await db.registros
    .where("matricula")
    .equals(matricula)
    .toArray();
  registros.sort((a, b) =>
    (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio),
  );
  return registros.at(-1);
}

/** Todos los registros (la lista los ordena con el dominio). */
export function listarRegistros(db: BitacoraDB): Promise<Registro[]> {
  return db.registros.toArray();
}

export function obtenerRegistro(
  db: BitacoraDB,
  id: string,
): Promise<Registro | undefined> {
  return db.registros.get(id);
}

/** Borra un registro. No toca el catálogo de aviones (CA-17). */
export function borrarRegistro(db: BitacoraDB, id: string): Promise<void> {
  return db.registros.delete(id);
}

/** Todo el contenido para la copia: registros y catálogo, sin filtro (CA-36). */
export async function leerTodo(
  db: BitacoraDB,
): Promise<{ registros: Registro[]; aviones: Avion[] }> {
  return {
    registros: await db.registros.toArray(),
    aviones: await db.aviones.toArray(),
  };
}

export interface ResumenRestauracion {
  anadidos: number;
  omitidos: number;
  avionesNuevos: number;
}

/**
 * Aplica una copia ya validada: añade los registros con id nuevo, omite los existentes y
 * añade al catálogo los aviones nuevos. Una sola transacción: o entra todo o nada.
 */
export function restaurarCopia(
  db: BitacoraDB,
  copia: CopiaJson,
): Promise<ResumenRestauracion> {
  return db.transaction("rw", db.registros, db.aviones, async () => {
    const ids = new Set(
      (await db.registros.toCollection().primaryKeys()) as string[],
    );
    const matriculas = new Set(
      (await db.aviones.toCollection().primaryKeys()) as string[],
    );
    const { nuevos, omitidos, avionesNuevos } = fusionar(
      copia,
      ids,
      matriculas,
    );
    await db.registros.bulkAdd(nuevos);
    await db.aviones.bulkAdd(avionesNuevos);
    return {
      anadidos: nuevos.length,
      omitidos,
      avionesNuevos: avionesNuevos.length,
    };
  });
}

/**
 * Importa las filas de un CSV ya validado. Los duplicados por contenido (tipo, fecha, matrícula,
 * hora de inicio y de fin) se omiten, ya existan en la base o se repitan en el archivo. Los aviones
 * nuevos entran en el catálogo. Una sola transacción: o entra todo o nada.
 */
export function importarFilas(
  db: BitacoraDB,
  borradores: BorradorFila[],
  nuevoId: () => string,
  ahora: string,
): Promise<ResumenRestauracion> {
  return db.transaction("rw", db.registros, db.aviones, async () => {
    const existentes = await db.registros.toArray();
    const matriculas = new Set((await db.aviones.toCollection().primaryKeys()) as string[]);
    const { nuevos, omitidos, avionesNuevos } = prepararImportacion(borradores, existentes, matriculas, nuevoId, ahora);
    await db.registros.bulkAdd(nuevos);
    await db.aviones.bulkAdd(avionesNuevos);
    return { anadidos: nuevos.length, omitidos, avionesNuevos: avionesNuevos.length };
  });
}
