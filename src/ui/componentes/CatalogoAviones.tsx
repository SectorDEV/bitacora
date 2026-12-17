import { useEffect, useState } from "preact/hooks";
import type { Avion, BitacoraDB } from "../../data/db";
import {
  anadirAvion,
  borrarAvion,
  contarRegistros,
  listarAviones,
  reemplazarAvion,
} from "../../data/repositorio";
import { validarAvion, type ErroresAvion } from "../../domain/catalogo";
import { Campo } from "./Campo";

interface Edicion {
  original: string; // matrícula que tenía
  avion: string;
  matricula: string;
}

/** Catálogo de aviones: añadir, renombrar y borrar. Los registros guardados no cambian (CA-17). */
export function CatalogoAviones({ db }: { db: BitacoraDB }) {
  const [aviones, setAviones] = useState<Avion[]>([]);
  const [nuevo, setNuevo] = useState({ avion: "", matricula: "" });
  const [erroresNuevo, setErroresNuevo] = useState<ErroresAvion>({});
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [erroresEdicion, setErroresEdicion] = useState<ErroresAvion>({});
  const [borrando, setBorrando] = useState<{
    matricula: string;
    registros: number;
  } | null>(null);
  const [fallo, setFallo] = useState("");

  const recargar = async () => setAviones(await listarAviones(db));
  useEffect(() => {
    recargar();
  }, []);

  async function anadir(e: Event) {
    e.preventDefault();
    setFallo("");
    const r = validarAvion(nuevo, aviones);
    if (!r.ok) return setErroresNuevo(r.errores);
    // El formulario se vacía ya, antes de esperar a la base: lo que se escriba después no se pierde.
    setNuevo({ avion: "", matricula: "" });
    setErroresNuevo({});
    try {
      await anadirAvion(db, r.avion);
      await recargar();
    } catch {
      setFallo("No se ha podido añadir el avión.");
    }
  }

  async function guardarEdicion(e: Event) {
    e.preventDefault();
    if (!edicion) return;
    setFallo("");
    const r = validarAvion(edicion, aviones, edicion.original);
    if (!r.ok) return setErroresEdicion(r.errores);
    try {
      await reemplazarAvion(db, edicion.original, r.avion);
      setEdicion(null);
      setErroresEdicion({});
      await recargar();
    } catch {
      setFallo("No se ha podido guardar el cambio.");
    }
  }

  async function pedirBorrado(matricula: string) {
    setEdicion(null);
    setBorrando({ matricula, registros: await contarRegistros(db, matricula) });
  }

  async function confirmarBorrado() {
    if (!borrando) return;
    setFallo("");
    try {
      await borrarAvion(db, borrando.matricula);
      setBorrando(null);
      await recargar();
    } catch {
      setFallo("No se ha podido borrar el avión.");
    }
  }

  return (
    <section class="ajustes-grupo" aria-label="Catálogo de aviones">
      <h2>Catálogo de aviones</h2>
      <p class="ayuda">
        Sirve para elegir rápido el avión. Renombrar o borrar una entrada no
        cambia los registros ya guardados.
      </p>

      {aviones.length === 0 ? (
        <p class="ayuda">
          Aún no hay aviones. Se añaden solos al guardar un vuelo, o puedes
          añadirlos aquí.
        </p>
      ) : (
        <ul class="lista-catalogo">
          {aviones.map((a) => (
            <li data-matricula={a.matricula}>
              {edicion?.original === a.matricula ? (
                <form class="formulario" onSubmit={guardarEdicion} noValidate>
                  <Campo etiqueta="Modelo" error={erroresEdicion.avion}>
                    <input
                      type="text"
                      value={edicion.avion}
                      onInput={(e) =>
                        setEdicion({ ...edicion, avion: e.currentTarget.value })
                      }
                    />
                  </Campo>
                  <Campo etiqueta="Matrícula" error={erroresEdicion.matricula}>
                    <input
                      type="text"
                      value={edicion.matricula}
                      autocapitalize="characters"
                      onInput={(e) =>
                        setEdicion({
                          ...edicion,
                          matricula: e.currentTarget.value,
                        })
                      }
                    />
                  </Campo>
                  <div class="botones">
                    <button
                      type="button"
                      onClick={() => (setEdicion(null), setErroresEdicion({}))}
                    >
                      Cancelar
                    </button>
                    <button type="submit" class="primario">
                      Guardar
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <span class="avion-nombre">
                    <strong>{a.matricula}</strong> · {a.avion}
                  </span>
                  <span class="avion-acciones">
                    <button
                      type="button"
                      aria-label={`Renombrar ${a.matricula}`}
                      onClick={() => (
                        setBorrando(null),
                        setErroresEdicion({}),
                        setEdicion({
                          original: a.matricula,
                          avion: a.avion,
                          matricula: a.matricula,
                        })
                      )}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      class="peligro-suave"
                      aria-label={`Borrar ${a.matricula}`}
                      onClick={() => pedirBorrado(a.matricula)}
                    >
                      Borrar
                    </button>
                  </span>
                </>
              )}
              {borrando?.matricula === a.matricula && (
                <div
                  class="confirmacion"
                  role="alertdialog"
                  aria-label="Confirmar borrado"
                >
                  <p>
                    ¿Quitar {a.matricula} del catálogo?{" "}
                    {borrando.registros > 0
                      ? `Sus ${borrando.registros} registros no se modifican.`
                      : "No tiene registros."}
                  </p>
                  <div class="botones">
                    <button type="button" onClick={() => setBorrando(null)}>
                      Cancelar
                    </button>
                    <button
                      type="button"
                      class="peligro"
                      onClick={confirmarBorrado}
                    >
                      Sí, quitar
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <form class="formulario nuevo-avion" onSubmit={anadir} noValidate>
        <h3>Añadir avión</h3>
        <Campo etiqueta="Modelo del avión" error={erroresNuevo.avion}>
          <input
            type="text"
            value={nuevo.avion}
            placeholder="Cessna 172"
            onInput={(e) =>
              setNuevo({ ...nuevo, avion: e.currentTarget.value })
            }
          />
        </Campo>
        <Campo etiqueta="Matrícula del avión" error={erroresNuevo.matricula}>
          <input
            type="text"
            value={nuevo.matricula}
            placeholder="EC-ABC"
            autocapitalize="characters"
            onInput={(e) =>
              setNuevo({ ...nuevo, matricula: e.currentTarget.value })
            }
          />
        </Campo>
        <button type="submit" class="accion">
          Añadir avión
        </button>
      </form>
      {fallo && (
        <p class="error" role="alert">
          {fallo}
        </p>
      )}
    </section>
  );
}
