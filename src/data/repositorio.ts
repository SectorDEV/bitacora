// Operaciones de lectura y escritura sobre la base. Sin lógica de cálculo:
// eso vive en src/domain/.
import type { BitacoraDB, Avion } from "./db";
import { fusionar, type CopiaJson } from "../domain/copia";
import { prepararImportacion, type BorradorFila } from "../domain/importacion";
import type { Registro } from "../domain/tipos";

const CLAVE_ULTIMO_AVION = "ultimoAvion";

/**
 * Guarda un registro. Todo en una sola transacción: o entra todo o nada.
 *
 * Alta: añade su avión al catálogo si es nuevo (por matrícula) y recuerda el último avión.
 * Edición (`anterior` = el registro tal como estaba): no toca el "último avión" ni
 * reescribe el catálogo, para no resucitar un avión borrado ni volver a un modelo
 * renombrado. Solo si se cambió de matrícula y la nueva no está en el catálogo, se añade.
 */
export async function guardarRegistro(
  db: BitacoraDB,
  reg: Registro,
  anterior?: Registro,
): Promise<void> {
  await db.transaction("rw", db.registros, db.aviones, db.meta, async () => {
    await db.registros.put(reg);
    if (!anterior) {
      await db.aviones.put({ matricula: reg.matricula, avion: reg.avion });
      await db.meta.put({ clave: CLAVE_ULTIMO_AVION, valor: reg.matricula });
    } else if (
      anterior.matricula !== reg.matricula &&
      !(await db.aviones.get(reg.matricula))
    ) {
      await db.aviones.put({ matricula: reg.matricula, avion: reg.avion });
    }
  });
}

const CLAVE_CAMPO_BASE = "campoBase";

/** Campo base (indicativo del aeródromo habitual); "" si no hay. */
export async function campoBase(db: BitacoraDB): Promise<string> {
  return (await db.meta.get(CLAVE_CAMPO_BASE))?.valor ?? "";
}

export async function guardarCampoBase(db: BitacoraDB, valor: string): Promise<void> {
  if (valor === "") await db.meta.delete(CLAVE_CAMPO_BASE);
  else await db.meta.put({ clave: CLAVE_CAMPO_BASE, valor });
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

/**
 * Borra todos los registros (vuelos y mantenimientos) y devuelve cuántos eran. Conserva el
 * catálogo de aviones y el campo base. No se puede deshacer: la interfaz pide confirmación.
 */
export async function borrarTodosLosRegistros(db: BitacoraDB): Promise<number> {
  return db.transaction("rw", db.registros, async () => {
    const total = await db.registros.count();
    await db.registros.clear();
    return total;
  });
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

export interface ResumenCopia extends ResumenRestauracion {
  /** El campo base de la copia se ha adoptado (aquí no había uno propio). */
  campoBaseAdoptado: boolean;
}

/**
 * Aplica una copia ya validada: añade los registros con id nuevo, omite los existentes y
 * añade al catálogo los aviones nuevos. El campo base de la copia solo se adopta si aquí no hay
 * uno (nunca se pisa el existente). Una sola transacción: o entra todo o nada.
 */
export function restaurarCopia(
  db: BitacoraDB,
  copia: CopiaJson,
): Promise<ResumenCopia> {
  return db.transaction("rw", db.registros, db.aviones, db.meta, async () => {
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
    let campoBaseAdoptado = false;
    if (copia.campoBase && !(await db.meta.get(CLAVE_CAMPO_BASE))) {
      await db.meta.put({ clave: CLAVE_CAMPO_BASE, valor: copia.campoBase });
      campoBaseAdoptado = true;
    }
    return {
      anadidos: nuevos.length,
      omitidos,
      avionesNuevos: avionesNuevos.length,
      campoBaseAdoptado,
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

/** Añade un avión al catálogo. Falla si ya existe esa matrícula (la matrícula es la clave). */
export async function anadirAvion(db: BitacoraDB, avion: Avion): Promise<void> {
  await db.aviones.add(avion);
}

/**
 * Cambia una entrada del catálogo (modelo y/o matrícula). Si cambia la matrícula, la entrada
 * se borra y se crea con la nueva, y el "último avión usado" la sigue. Los registros ya
 * guardados NO se tocan: llevan su propia copia de avion y matricula (CA-17).
 */
export function reemplazarAvion(db: BitacoraDB, matriculaAnterior: string, nuevo: Avion): Promise<void> {
  return db.transaction("rw", db.aviones, db.meta, async () => {
    if (nuevo.matricula !== matriculaAnterior) {
      if (await db.aviones.get(nuevo.matricula)) throw new Error("Ya hay un avión con esa matrícula.");
      await db.aviones.delete(matriculaAnterior);
      const ultimo = await db.meta.get(CLAVE_ULTIMO_AVION);
      if (ultimo?.valor === matriculaAnterior) await db.meta.put({ clave: CLAVE_ULTIMO_AVION, valor: nuevo.matricula });
    }
    await db.aviones.put(nuevo);
  });
}

/** Borra una entrada del catálogo. No modifica ningún registro (CA-17). */
export async function borrarAvion(db: BitacoraDB, matricula: string): Promise<void> {
  await db.aviones.delete(matricula);
}

/** Cuántos registros usan una matrícula (para avisar al borrar o renombrar). */
export function contarRegistros(db: BitacoraDB, matricula: string): Promise<number> {
  return db.registros.where("matricula").equals(matricula).count();
}
