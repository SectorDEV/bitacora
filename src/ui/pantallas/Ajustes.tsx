import { useState } from "preact/hooks";
import type { BitacoraDB } from "../../data/db";
import { leerTodo, restaurarCopia } from "../../data/repositorio";
import { crearCopia, validarCopia } from "../../domain/copia";
import { aCsv } from "../../domain/csv";
import { descargar } from "../descarga";
import { hoyLocal } from "../fecha";

const MAX_ERRORES_VISIBLES = 20;

interface Mensaje {
  clase: "ok" | "error" | "aviso";
  titulo: string;
  detalles: string[];
}

export function Ajustes({ db }: { db: BitacoraDB }) {
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);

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
    const copia = crearCopia(registros, aviones, new Date().toISOString());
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
      if (r.omitidos > 0) {
        detalles.push(
          `${r.omitidos} registros se han omitido porque ya existían (mismo identificador). No se ha modificado ninguno.`,
        );
      }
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
        <h2>Restaurar</h2>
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
