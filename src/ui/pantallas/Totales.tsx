import { useEffect, useMemo, useState } from "preact/hooks";
import type { BitacoraDB } from "../../data/db";
import { listarRegistros } from "../../data/repositorio";
import { textoTotales } from "../../domain/formato";
import {
  anioMesDe,
  desplazarMes,
  textoMes,
  type AnioMes,
} from "../../domain/periodos";
import type { Registro } from "../../domain/tipos";
import {
  filtroVigente,
  totales,
  type Filtro,
  type Periodo,
} from "../../domain/totales";
import { FiltroAvion } from "../componentes/FiltroAvion";
import { hoyLocal } from "../fecha";

type Modo = "mes" | "anio" | "total";
const MODOS: { id: Modo; texto: string }[] = [
  { id: "mes", texto: "Mes" },
  { id: "anio", texto: "Año" },
  { id: "total", texto: "Total" },
];

interface Props {
  db: BitacoraDB;
  filtro: Filtro;
  alCambiarFiltro: (filtro: Filtro) => void;
}

export function Totales({ db, filtro, alCambiarFiltro }: Props) {
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [modo, setModo] = useState<Modo>("mes");
  const [actual, setActual] = useState<AnioMes>(() => anioMesDe(hoyLocal()));

  useEffect(() => {
    listarRegistros(db).then(setRegistros);
  }, []);

  // Si la matrícula filtrada se queda sin registros, el filtro vuelve a "Todos".
  const efectivo = filtroVigente(registros, filtro);
  useEffect(() => {
    if (registros.length > 0 && efectivo !== filtro) alCambiarFiltro(efectivo);
  }, [registros, efectivo, filtro]);

  const periodo: Periodo =
    modo === "total"
      ? { tipo: "total" }
      : modo === "anio"
        ? { tipo: "anio", anio: actual.anio }
        : { tipo: "mes", ...actual };
  const t = useMemo(
    () => textoTotales(totales(registros, periodo, efectivo)),
    [registros, modo, actual, efectivo],
  );

  const titulo =
    modo === "total"
      ? "Todos los registros"
      : modo === "anio"
        ? String(actual.anio)
        : textoMes(actual);
  const mover = (delta: number) =>
    setActual((a) =>
      modo === "anio" ? { ...a, anio: a.anio + delta } : desplazarMes(a, delta),
    );

  const filas: [string, string, string][] = [
    ["Vuelos", t.vuelos, "vuelos"],
    ["Mantenimientos", t.mantenimientos, "mantenimientos"],
    ["Tiempo de vuelo", t.vuelo, "vuelo"],
    ["Aterrizajes", t.aterrizajes, "aterrizajes"],
    ["Tiempo de bloque", t.bloque, "bloque"],
    ["Cuentahoras", t.cuentahoras, "cuentahoras"],
    ["Litros repostados", t.repostado, "repostado"],
    ["Litros consumidos", t.consumido, "consumido"],
    ["Consumo medio", t.consumoMedio, "consumoMedio"],
  ];

  return (
    <main class="con-nav">
      <h1>Totales</h1>
      <FiltroAvion
        registros={registros}
        filtro={efectivo}
        alCambiar={alCambiarFiltro}
      />
      <div class="segmentos" role="group" aria-label="Periodo">
        {MODOS.map((m) => (
          <button
            type="button"
            class={m.id === modo ? "activa" : ""}
            aria-pressed={m.id === modo}
            onClick={() => setModo(m.id)}
          >
            {m.texto}
          </button>
        ))}
      </div>
      <div class="selector-periodo">
        <button
          type="button"
          aria-label="Anterior"
          disabled={modo === "total"}
          onClick={() => mover(-1)}
        >
          ‹
        </button>
        <strong data-test="periodo">{titulo}</strong>
        <button
          type="button"
          aria-label="Siguiente"
          disabled={modo === "total"}
          onClick={() => mover(1)}
        >
          ›
        </button>
      </div>
      <section class="calculo" aria-label="Totales del periodo">
        <dl>
          {filas.map(([etiqueta, valor, id]) => (
            <>
              <dt>{etiqueta}</dt>
              <dd data-test={id}>{valor}</dd>
            </>
          ))}
        </dl>
      </section>
    </main>
  );
}
