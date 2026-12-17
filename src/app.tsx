import { useState } from "preact/hooks";
import { BitacoraDB } from "./data/db";
import { obtenerRegistro } from "./data/repositorio";
import type { Vuelo } from "./domain/tipos";
import type { Filtro } from "./domain/totales";
import { EditorVuelo } from "./ui/pantallas/EditorVuelo";
import { NavInferior, type Pestana } from "./ui/componentes/NavInferior";
import { ListaVuelos } from "./ui/pantallas/ListaVuelos";
import { Totales } from "./ui/pantallas/Totales";

// Una sola base para toda la app. Totales, gráficos y ajustes llegan en las
// iteraciones siguientes (ver PLAN.md).
const db = new BitacoraDB();

type Pantalla = { nombre: Pestana } | { nombre: "editor"; vuelo?: Vuelo };

export function App() {
  const [pantalla, setPantalla] = useState<Pantalla>({ nombre: "lista" });
  // Filtro global por matrícula: lo comparten Vuelos y Totales (y los gráficos más
  // adelante). Vive solo en memoria: al abrir la app vuelve a "Todos".
  const [filtro, setFiltro] = useState<Filtro>(null);
  const aLista = () => setPantalla({ nombre: "lista" });

  if (pantalla.nombre === "editor") {
    // `key` fuerza un formulario nuevo al cambiar de vuelo.
    return <EditorVuelo key={pantalla.vuelo?.id ?? "nuevo"} db={db} {...(pantalla.vuelo ? { vuelo: pantalla.vuelo } : {})} alTerminar={aLista} />;
  }
  return (
    <>
      {pantalla.nombre === "totales" ? (
        <Totales db={db} filtro={filtro} alCambiarFiltro={setFiltro} />
      ) : (
        <ListaVuelos
          db={db}
          filtro={filtro}
          alCambiarFiltro={setFiltro}
          alNuevo={() => setPantalla({ nombre: "editor" })}
          alEditar={async (id) => {
            const reg = await obtenerRegistro(db, id);
            if (reg?.tipo === "vuelo") setPantalla({ nombre: "editor", vuelo: reg });
          }}
        />
      )}
      <NavInferior activa={pantalla.nombre} alCambiar={(p) => setPantalla({ nombre: p })} />
    </>
  );
}
