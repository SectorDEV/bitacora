import { useEffect, useMemo, useState } from "preact/hooks";
import type { BitacoraDB } from "../../data/db";
import { listarRegistros } from "../../data/repositorio";
import {
  consumoMedioPorMes,
  consumoPorRegistro,
  horasPorAvion,
  horasPorMes,
  textoEjeHoras,
  ULTIMOS_REGISTROS,
  type SerieHoras,
} from "../../domain/graficos";
import { INICIALES_MES, textoMes } from "../../domain/periodos";
import type { Registro } from "../../domain/tipos";
import { filtroVigente, type Filtro } from "../../domain/totales";
import { FiltroAvion } from "../componentes/FiltroAvion";
import {
  BarrasHorizontales,
  GraficoBarras,
  GraficoLinea,
  GraficoPuntos,
  SinDatos,
  Tarjeta,
} from "../componentes/graficos";
import { hoyLocal } from "../fecha";

const SERIES: { id: SerieHoras; texto: string }[] = [
  { id: "bloque", texto: "Bloque" },
  { id: "vuelo", texto: "Vuelo" },
  { id: "cuentahoras", texto: "Cuentahoras" },
];

interface Props {
  db: BitacoraDB;
  filtro: Filtro;
  alCambiarFiltro: (filtro: Filtro) => void;
}

const textoEjeConsumo = (v: number) => String(v).replace(".", ",");

export function Graficos({ db, filtro, alCambiarFiltro }: Props) {
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [anio, setAnio] = useState(() => Number(hoyLocal().slice(0, 4)));
  const [serie, setSerie] = useState<SerieHoras>("bloque");

  useEffect(() => {
    listarRegistros(db).then(setRegistros);
  }, []);

  // Si la matrícula filtrada se queda sin registros, el filtro vuelve a "Todos".
  const efectivo = filtroVigente(registros, filtro);
  useEffect(() => {
    if (registros.length > 0 && efectivo !== filtro) alCambiarFiltro(efectivo);
  }, [registros, efectivo, filtro]);

  const horas = useMemo(
    () => horasPorMes(registros, anio, serie, efectivo),
    [registros, anio, serie, efectivo],
  );
  const consumoMes = useMemo(
    () => consumoMedioPorMes(registros, anio, efectivo),
    [registros, anio, efectivo],
  );
  const porRegistro = useMemo(
    () => consumoPorRegistro(registros, efectivo),
    [registros, efectivo],
  );
  const porAvion = useMemo(() => horasPorAvion(registros), [registros]); // ignora el filtro

  const nombres = horas.map((b) => textoMes({ anio, mes: b.mes }));

  return (
    <main class="con-nav">
      <h1>Gráficos</h1>
      <FiltroAvion
        registros={registros}
        filtro={efectivo}
        alCambiar={alCambiarFiltro}
      />

      <Tarjeta titulo="Horas por mes">
        <div class="selector-periodo">
          <button
            type="button"
            aria-label="Año anterior"
            onClick={() => setAnio((a) => a - 1)}
          >
            ‹
          </button>
          <strong data-test="anio">{anio}</strong>
          <button
            type="button"
            aria-label="Año siguiente"
            onClick={() => setAnio((a) => a + 1)}
          >
            ›
          </button>
        </div>
        <div class="segmentos" role="group" aria-label="Serie">
          {SERIES.map((s) => (
            <button
              type="button"
              class={s.id === serie ? "activa" : ""}
              aria-pressed={s.id === serie}
              onClick={() => setSerie(s.id)}
            >
              {s.texto}
            </button>
          ))}
        </div>
        {horas.every((b) => b.valor === 0) ? (
          <SinDatos />
        ) : (
          <GraficoBarras
            key={`${serie}-${anio}`}
            titulo={`Horas por mes, ${SERIES.find((s) => s.id === serie)!.texto}, ${anio}`}
            valores={horas.map((b) => b.valor)}
            etiquetas={INICIALES_MES}
            nombres={nombres}
            textos={horas.map((b) => b.texto)}
            textoEje={(v) => textoEjeHoras(v, serie)}
          />
        )}
      </Tarjeta>

      <Tarjeta titulo={`Consumo medio por mes (${anio})`}>
        {consumoMes.every((p) => p.valor === null) ? (
          <SinDatos />
        ) : (
          <GraficoLinea
            key={anio}
            titulo={`Consumo medio por mes, ${anio}`}
            valores={consumoMes.map((p) => p.valor)}
            etiquetas={INICIALES_MES}
            nombres={nombres}
            textos={consumoMes.map((p) => p.texto)}
            textoEje={textoEjeConsumo}
          />
        )}
      </Tarjeta>

      <Tarjeta titulo={`Consumo por registro (últimos ${ULTIMOS_REGISTROS})`}>
        {porRegistro.length === 0 ? (
          <SinDatos />
        ) : (
          <GraficoPuntos
            titulo="Consumo por registro"
            puntos={porRegistro}
            textoEje={textoEjeConsumo}
          />
        )}
      </Tarjeta>

      <Tarjeta titulo="Horas por avión (todos los registros)">
        {porAvion.length === 0 ? (
          <SinDatos />
        ) : (
          <>
            <BarrasHorizontales
              titulo="Tiempo de bloque por avión"
              barras={porAvion.map((a) => ({
                etiqueta: a.matricula,
                valor: a.bloqueMin,
                texto: a.texto,
              }))}
            />
            <p class="ayuda">Este gráfico ignora el filtro por avión.</p>
          </>
        )}
      </Tarjeta>
    </main>
  );
}
