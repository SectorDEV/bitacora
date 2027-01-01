import { useEffect, useState } from "preact/hooks";
import type { BitacoraDB } from "../../data/db";
import { listarRegistros } from "../../data/repositorio";
import { filaLista, filtrarPorTipo, ordenarRecientes, type FiltroTipo as ValorTipo } from "../../domain/lista";
import type { Registro } from "../../domain/tipos";
import { aplicarFiltro, filtroVigente, type Filtro } from "../../domain/totales";
import { FiltroAvion } from "../componentes/FiltroAvion";
import { FiltroTipo } from "../componentes/FiltroTipo";

interface Props {
  db: BitacoraDB;
  alNuevo: () => void;
  alEditar: (id: string) => void;
  filtro: Filtro;
  alCambiarFiltro: (filtro: Filtro) => void;
}

export function ListaVuelos({ db, alNuevo, alEditar, filtro, alCambiarFiltro }: Props) {
  const [registros, setRegistros] = useState<Registro[] | null>(null);
  const [tipo, setTipo] = useState<ValorTipo>("");

  useEffect(() => {
    listarRegistros(db).then(setRegistros);
  }, []);

  // Si la matrícula filtrada se queda sin registros, el filtro vuelve a "Todos".
  const efectivo = registros === null ? filtro : filtroVigente(registros, filtro);
  useEffect(() => {
    if (efectivo !== filtro) alCambiarFiltro(efectivo);
  }, [efectivo, filtro]);

  const filas = registros === null ? null : ordenarRecientes(filtrarPorTipo(aplicarFiltro(registros, efectivo), tipo)).map(filaLista);

  return (
    <main class="con-nav">
      <h1>Vuelos</h1>
      {registros && registros.length > 0 && (
        <div class="filtros">
          <FiltroAvion registros={registros} filtro={efectivo} alCambiar={alCambiarFiltro} />
          <FiltroTipo filtro={tipo} alCambiar={setTipo} />
        </div>
      )}
      {filas === null ? null : filas.length === 0 && registros && registros.length > 0 ? (
        <p class="vacio" data-test="sin-resultados">
          Ningún registro coincide con el filtro.
        </p>
      ) : filas.length === 0 ? (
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
                <span class="fila-avion">{f.avion}</span>
                {f.detalle && (
                  <span class="fila-ruta" data-test="detalle">
                    {f.detalle}
                  </span>
                )}
                <span class="fila-horas">
                  <span>
                    <small>Encendido</small> {f.horaInicio}
                  </span>
                  <span>
                    <small>Apagado</small> {f.horaFin}
                  </span>
                  {f.tipo === "vuelo" && (
                    <>
                      <span class="verde">
                        <small>
                          <span aria-hidden="true">🛫</span> Despegue
                        </small>{" "}
                        {f.horaDespegue}
                      </span>
                      <span class="verde">
                        <small>
                          <span aria-hidden="true">🛬</span> Aterrizaje
                        </small>{" "}
                        {f.horaAterrizaje}
                      </span>
                    </>
                  )}
                </span>
                <span class="fila-bloque" data-test="cuentahoras">
                  <span aria-hidden="true">⏱</span> <small>Cuentahoras</small> {f.cuentahoras}
                  <span class="fila-dif"> +{f.cuentahorasDif}</span>
                </span>
                <span class="fila-datos">
                  {f.tipo === "vuelo" && (
                    <span>
                      <small>Vuelo</small> {f.vuelo}
                    </span>
                  )}
                  <span>
                    <small>Bloque</small> {f.bloque}
                  </span>
                  {f.tipo === "vuelo" && (
                    <span data-test="aterrizajes">
                      <small>Aterrizajes</small> {f.aterrizajes}
                    </span>
                  )}
                  <span>
                    <small>Consumo</small> {f.consumo}
                  </span>
                </span>
                {(f.repostado || f.consumido) && (
                  <span class="fila-combustible" data-test="combustible">
                    <span aria-hidden="true">⛽</span>
                    {f.repostado && <span>Repostado {f.repostado}</span>}
                    {f.consumido && <span>Consumido {f.consumido}</span>}
                  </span>
                )}
                {f.observaciones && (
                  <span class="fila-notas" data-test="observaciones">
                    <span aria-hidden="true">📝</span> {f.observaciones}
                  </span>
                )}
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
