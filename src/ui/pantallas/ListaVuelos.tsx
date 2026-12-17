import { useEffect, useState } from "preact/hooks";
import type { BitacoraDB } from "../../data/db";
import { listarRegistros } from "../../data/repositorio";
import { filaLista, ordenarRecientes } from "../../domain/lista";
import type { Registro } from "../../domain/tipos";
import { aplicarFiltro, filtroVigente, type Filtro } from "../../domain/totales";
import { FiltroAvion } from "../componentes/FiltroAvion";

interface Props {
  db: BitacoraDB;
  alNuevo: () => void;
  alEditar: (id: string) => void;
  filtro: Filtro;
  alCambiarFiltro: (filtro: Filtro) => void;
}

export function ListaVuelos({ db, alNuevo, alEditar, filtro, alCambiarFiltro }: Props) {
  const [registros, setRegistros] = useState<Registro[] | null>(null);

  useEffect(() => {
    listarRegistros(db).then(setRegistros);
  }, []);

  // Si la matrícula filtrada se queda sin registros, el filtro vuelve a "Todos".
  const efectivo = registros === null ? filtro : filtroVigente(registros, filtro);
  useEffect(() => {
    if (efectivo !== filtro) alCambiarFiltro(efectivo);
  }, [efectivo, filtro]);

  const filas = registros === null ? null : ordenarRecientes(aplicarFiltro(registros, efectivo)).map(filaLista);

  return (
    <main class="con-nav">
      <h1>Vuelos</h1>
      {registros && <FiltroAvion registros={registros} filtro={efectivo} alCambiar={alCambiarFiltro} />}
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
                onClick={() => alEditar(f.id)}
              >
                <span class="fila-cabecera">
                  <strong>{f.fecha}</strong>
                  <span class="matricula">
                    {f.tipo === "mantenimiento" ? "Mantenimiento · " : ""}
                    {f.matricula}
                  </span>
                </span>
                {f.detalle && (
                  <span class="fila-ruta" data-test="detalle">
                    {f.detalle}
                  </span>
                )}
                <span class="fila-datos">
                  {f.tipo === "vuelo" && (
                    <span>
                      <small>Vuelo</small> {f.vuelo}
                    </span>
                  )}
                  <span>
                    <small>Bloque</small> {f.bloque}
                  </span>
                  <span>
                    <small>Consumo</small> {f.consumo}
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
