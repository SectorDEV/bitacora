import { useEffect, useState } from "preact/hooks";
import type { BitacoraDB } from "../../data/db";
import { campoBase, guardarCampoBase } from "../../data/repositorio";
import { normalizarCampoBase } from "../../domain/catalogo";
import { Campo } from "./Campo";

/** Ajuste "Campo base": indicativo del aeródromo donde se suele volar. Es la salida y la llegada de un vuelo nuevo. */
export function CampoBase({ db }: { db: BitacoraDB }) {
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    campoBase(db).then(setTexto);
  }, []);

  async function guardar(e: Event) {
    e.preventDefault();
    setGuardado(false);
    const r = normalizarCampoBase(texto);
    if (!r.ok) return setError(r.error);
    setError("");
    try {
      await guardarCampoBase(db, r.valor);
      setTexto(r.valor);
      setGuardado(true);
    } catch {
      setError("No se ha podido guardar el campo base.");
    }
  }

  return (
    <section class="ajustes-grupo">
      <h2>Campo base</h2>
      <form class="nuevo-avion" onSubmit={guardar} noValidate>
        <Campo
          etiqueta="Campo base"
          error={error}
          ayuda="Indicativo del aeródromo donde sueles volar (ej. LECU). Será la salida y la llegada de los vuelos nuevos. Déjalo vacío si no quieres ninguno."
        >
          <input
            type="text"
            autocapitalize="characters"
            value={texto}
            onInput={(e) => {
              setTexto(e.currentTarget.value);
              setGuardado(false);
            }}
          />
        </Campo>
        <button type="submit" class="accion">
          Guardar campo base
        </button>
        {guardado && (
          <p class="ok" role="status">
            Campo base guardado.
          </p>
        )}
      </form>
    </section>
  );
}
