import { useEffect, useState } from "preact/hooks";
import type { BitacoraDB } from "../../data/db";
import { listarRegistros } from "../../data/repositorio";
import { filaLista, ordenarRecientes, type FilaLista } from "../../domain/lista";

interface Props {
  db: BitacoraDB;
  alNuevo: () => void;
  alEditar: (id: string) => void;
}

export function ListaVuelos({ db, alNuevo, alEditar }: Props) {
  const [filas, setFilas] = useState<FilaLista[] | null>(null);

  useEffect(() => {
    listarRegistros(db).then((registros) => setFilas(ordenarRecientes(registros).map(filaLista)));
  }, []);

  return (
    <main class="con-nav">
      <h1>Vuelos</h1>
      {filas === null ? null : filas.length === 0 ? (
        <section class="vacio">
          <p>Aún no hay vuelos en tu bitácora.</p>
          <p>Cuando quieras, registra el primero: aquí tendrás todos tus vuelos a mano.</p>
          <button type="button" class="guardar" onClick={alNuevo}>
            Registrar el primer vuelo
          </button>
        </section>
      ) : (
        <ul class="lista">
          {filas.map((f) => (
            <li>
              <button
                type="button"
                class="fila"
                // Los mantenimientos aún no se pueden editar (llegan más adelante).
                disabled={f.tipo !== "vuelo"}
                onClick={() => alEditar(f.id)}
              >
                <span class="fila-cabecera">
                  <strong>{f.fecha}</strong>
                  <span class="matricula">
                    {f.tipo === "mantenimiento" ? "Mantenimiento · " : ""}
                    {f.matricula}
                  </span>
                </span>
                <span class="fila-datos">
                  <span>
                    <small>Vuelo</small> {f.vuelo}
                  </span>
                  <span>
                    <small>Bloque</small> {f.bloque}
                  </span>
                  <span>
                    <small>Consumido</small> {f.consumido}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" class="flotante" aria-label="Nuevo vuelo" onClick={alNuevo}>
        +
      </button>
    </main>
  );
}
