// Base de datos local (IndexedDB a través de Dexie). Los datos no salen del dispositivo.
// Esquema v1 (PLAN 3): registros, aviones y meta.
//
// Para cambiar la forma de los datos: añade `this.version(2).stores({...}).upgrade(...)`
// SIN tocar la versión 1; Dexie ejecuta las migraciones que falten.
import Dexie, { type EntityTable } from "dexie";
import type { Registro } from "../domain/tipos";

export interface Avion {
  matricula: string; // clave
  avion: string;
}

export interface Meta {
  clave: string; // clave
  valor: string;
}

export class BitacoraDB extends Dexie {
  registros!: EntityTable<Registro, "id">;
  aviones!: EntityTable<Avion, "matricula">;
  meta!: EntityTable<Meta, "clave">;

  constructor(nombre = "bitacora") {
    super(nombre);
    this.version(1).stores({
      registros: "id, fecha, matricula",
      aviones: "matricula",
      meta: "clave",
    });
  }
}
