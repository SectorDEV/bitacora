import { useState } from "preact/hooks";
import type { BitacoraDB } from "../../data/db";
import {
  borrarTodosLosRegistros,
  campoBase,
  importarFilas,
  leerTodo,
  restaurarCopia,
} from "../../data/repositorio";
import { confirmaBorradoTotal, PALABRA_BORRADO } from "../../domain/borrado";
import { crearCopia, validarCopia } from "../../domain/copia";
import { aCsv } from "../../domain/csv";
import { leerCsv } from "../../domain/importacion";
import { CampoBase } from "../componentes/CampoBase";
import { CatalogoAviones } from "../componentes/CatalogoAviones";
import { descargar } from "../descarga";
import { hoyLocal } from "../fecha";
import { nuevoId } from "../id";

const MAX_ERRORES_VISIBLES = 20;

interface Mensaje {
  clase: "ok" | "error" | "aviso";
  titulo: string;
  detalles: string[];
}

export function Ajustes({ db }: { db: BitacoraDB }) {
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  // Sube al importar o restaurar para que el catálogo se vuelva a leer de la base.
  const [versionCatalogo, setVersionCatalogo] = useState(0);
  const [borrando, setBorrando] = useState(false);
  const [palabra, setPalabra] = useState("");

  // Las exportaciones ignoran siempre el filtro por avión: llevan todos los registros (CA-36).
  async function exportarCsv() {
    const { registros } = await leerTodo(db);
    descargar(
      `bitacora-${hoyLocal()}.csv`,
      aCsv(registros),
      "text/csv;charset=utf-8",
    );
    setMensaje({
      clase: "ok",
      titulo: `CSV creado con ${registros.length} registros.`,
      detalles: [],
    });
  }

  async function crearCopiaJson() {
    const { registros, aviones } = await leerTodo(db);
    const copia = crearCopia(registros, aviones, new Date().toISOString(), await campoBase(db));
    descargar(
      `bitacora-copia-${hoyLocal()}.json`,
      JSON.stringify(copia, null, 2),
      "application/json",
    );
    setMensaje({
      clase: "ok",
      titulo: `Copia creada con ${registros.length} registros.`,
      detalles: [],
    });
  }

  /** UTF-8 (con o sin BOM); si no lo es, Windows-1252, que es como Excel guarda un "CSV" antiguo. */
  async function leerTexto(archivo: File): Promise<string> {
    const bytes = await archivo.arrayBuffer();
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return new TextDecoder("windows-1252").decode(bytes);
    }
  }

  async function importarCsv(e: Event) {
    const entrada = e.currentTarget as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = ""; // permite elegir de nuevo el mismo archivo
    if (!archivo) return;

    const lectura = leerCsv(await leerTexto(archivo), hoyLocal());
    if (!lectura.ok) {
      const { errores } = lectura;
      const detalles = errores
        .slice(0, MAX_ERRORES_VISIBLES)
        .map((x) => `Línea ${x.linea}, columna ${x.columna}: ${x.motivo}`);
      if (errores.length > MAX_ERRORES_VISIBLES)
        detalles.push(
          `… y ${errores.length - MAX_ERRORES_VISIBLES} errores más.`,
        );
      setMensaje({
        clase: "error",
        titulo: "El CSV tiene errores. No se ha importado ninguna fila.",
        detalles,
      });
      return;
    }
    try {
      const r = await importarFilas(
        db,
        lectura.borradores,
        nuevoId,
        new Date().toISOString(),
      );
      const detalles: string[] = [];
      if (r.avionesNuevos > 0)
        detalles.push(`Aviones nuevos en el catálogo: ${r.avionesNuevos}.`);
      if (r.omitidos > 0) {
        detalles.push(
          `${r.omitidos} filas se han omitido por duplicadas (mismo tipo, fecha, matrícula y horas). No se ha modificado ningún registro.`,
        );
      }
      setVersionCatalogo((v) => v + 1);
      setMensaje({
        clase: r.omitidos > 0 ? "aviso" : "ok",
        titulo: `CSV importado: ${r.anadidos} añadidos, ${r.omitidos} omitidos.`,
        detalles,
      });
    } catch {
      setMensaje({
        clase: "error",
        titulo:
          "No se ha podido importar el CSV. No se ha cambiado ningún dato.",
        detalles: [],
      });
    }
  }

  function cerrarBorrado() {
    setBorrando(false);
    setPalabra("");
  }

  async function borrarTodo() {
    if (!confirmaBorradoTotal(palabra)) return;
    try {
      const total = await borrarTodosLosRegistros(db);
      cerrarBorrado();
      setVersionCatalogo((v) => v + 1);
      setMensaje({
        clase: "ok",
        titulo: `Se han borrado ${total} registros. El catálogo de aviones y el campo base se conservan.`,
        detalles: [],
      });
    } catch {
      setMensaje({
        clase: "error",
        titulo: "No se han podido borrar los registros.",
        detalles: [],
      });
    }
  }

  async function restaurar(e: Event) {
    const entrada = e.currentTarget as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = ""; // permite elegir de nuevo el mismo archivo
    if (!archivo) return;

    let datos: unknown;
    try {
      datos = JSON.parse(await archivo.text());
    } catch {
      setMensaje({
        clase: "error",
        titulo:
          "El archivo no es un JSON válido. No se ha cambiado ningún dato.",
        detalles: [],
      });
      return;
    }
    const resultado = validarCopia(datos, hoyLocal());
    if (!resultado.ok) {
      const { errores } = resultado;
      const detalles = errores.slice(0, MAX_ERRORES_VISIBLES);
      if (errores.length > MAX_ERRORES_VISIBLES)
        detalles.push(
          `… y ${errores.length - MAX_ERRORES_VISIBLES} errores más.`,
        );
      setMensaje({
        clase: "error",
        titulo: "La copia no es válida. No se ha cambiado ningún dato.",
        detalles,
      });
      return;
    }
    try {
      const r = await restaurarCopia(db, resultado.copia);
      const detalles: string[] = [];
      if (r.avionesNuevos > 0)
        detalles.push(`Aviones nuevos en el catálogo: ${r.avionesNuevos}.`);
      if (r.campoBaseAdoptado)
        detalles.push(`Campo base recuperado: ${resultado.copia.campoBase}.`);
      if (r.omitidos > 0) {
        detalles.push(
          `${r.omitidos} registros se han omitido porque ya existían (mismo identificador). No se ha modificado ninguno.`,
        );
      }
      setVersionCatalogo((v) => v + 1);
      setMensaje({
        clase: r.omitidos > 0 ? "aviso" : "ok",
        titulo: `Copia restaurada: ${r.anadidos} añadidos, ${r.omitidos} omitidos.`,
        detalles,
      });
    } catch {
      setMensaje({
        clase: "error",
        titulo:
          "No se ha podido restaurar la copia. No se ha cambiado ningún dato.",
        detalles: [],
      });
    }
  }

  return (
    <main class="con-nav">
      <h1>Ajustes</h1>

      <section class="aviso-datos">
        <p>
          <strong>Tus datos están solo en este móvil.</strong> Si borras los
          datos del navegador o desinstalas la app, se eliminan. Haz copias de
          seguridad de vez en cuando.
        </p>
      </section>

      <CampoBase key={versionCatalogo} db={db} />

      <CatalogoAviones key={versionCatalogo} db={db} />

      <section class="ajustes-grupo">
        <h2>Exportar</h2>
        <button type="button" class="accion" onClick={exportarCsv}>
          Exportar CSV (para Excel)
        </button>
        <button type="button" class="accion" onClick={crearCopiaJson}>
          Crear copia JSON
        </button>
      </section>

      <section class="ajustes-grupo">
        <h2>Importar y restaurar</h2>
        <label class="accion archivo">
          Importar CSV
          <input type="file" accept=".csv,text/csv" onChange={importarCsv} />
        </label>
        <p class="ayuda">
          Solo el formato que exporta esta app. Si una fila tiene errores no se
          importa ninguna. Las filas duplicadas se omiten.
        </p>
        <label class="accion archivo">
          Restaurar copia JSON
          <input
            type="file"
            accept="application/json,.json"
            onChange={restaurar}
          />
        </label>
        <p class="ayuda">
          Se añaden los registros que no existen. Los que ya existen se omiten y
          no se modifican.
        </p>
      </section>

      <section class="ajustes-grupo">
        <h2>Borrar datos</h2>
        {!borrando ? (
          <button
            type="button"
            class="accion peligro-suave"
            onClick={() => setBorrando(true)}
          >
            Borrar todos los registros
          </button>
        ) : (
          <div
            class="confirmacion"
            role="alertdialog"
            aria-label="Confirmar borrado de todos los registros"
          >
            <p>
              Se borrarán todos los vuelos y mantenimientos. No se puede
              deshacer. Crea antes una copia JSON.
            </p>
            <label class="campo">
              <span class="etiqueta">
                Escribe {PALABRA_BORRADO} para confirmar
              </span>
              <input
                type="text"
                value={palabra}
                autocapitalize="characters"
                autocomplete="off"
                onInput={(e) => setPalabra(e.currentTarget.value)}
              />
            </label>
            <div class="botones">
              <button type="button" onClick={cerrarBorrado}>
                Cancelar
              </button>
              <button
                type="button"
                class="peligro"
                disabled={!confirmaBorradoTotal(palabra)}
                onClick={borrarTodo}
              >
                Borrar todo
              </button>
            </div>
          </div>
        )}
      </section>

      {mensaje && (
        <section
          class={`mensaje ${mensaje.clase}`}
          role={mensaje.clase === "error" ? "alert" : "status"}
        >
          <p>{mensaje.titulo}</p>
          {mensaje.detalles.length > 0 && (
            <ul>
              {mensaje.detalles.map((d) => (
                <li>{d}</li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
