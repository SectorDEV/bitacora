import { useState } from "preact/hooks";
import { BitacoraDB } from "./data/db";
import { obtenerRegistro } from "./data/repositorio";
import type { Vuelo } from "./domain/tipos";
import { EditorVuelo } from "./ui/pantallas/EditorVuelo";
import { ListaVuelos } from "./ui/pantallas/ListaVuelos";

// Una sola base para toda la app. Totales, gráficos y ajustes llegan en las
// iteraciones siguientes (ver PLAN.md).
const db = new BitacoraDB();

type Pantalla = { nombre: "lista" } | { nombre: "editor"; vuelo?: Vuelo };

export function App() {
  const [pantalla, setPantalla] = useState<Pantalla>({ nombre: "lista" });
  const aLista = () => setPantalla({ nombre: "lista" });

  if (pantalla.nombre === "editor") {
    // `key` fuerza un formulario nuevo al cambiar de vuelo.
    return <EditorVuelo key={pantalla.vuelo?.id ?? "nuevo"} db={db} {...(pantalla.vuelo ? { vuelo: pantalla.vuelo } : {})} alTerminar={aLista} />;
  }
  return (
    <ListaVuelos
      db={db}
      alNuevo={() => setPantalla({ nombre: "editor" })}
      alEditar={async (id) => {
        const reg = await obtenerRegistro(db, id);
        if (reg?.tipo === "vuelo") setPantalla({ nombre: "editor", vuelo: reg });
      }}
    />
  );
}
