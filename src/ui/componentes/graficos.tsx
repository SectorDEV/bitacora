// Gráficos en SVG propio: sin librerías ni recursos externos, funcionan sin conexión.
// Al pulsar (o con teclado) un punto o una barra se muestra su valor exacto debajo.
import { useState } from "preact/hooks";
import type { ComponentChildren } from "preact";

const W = 320;
const H = 190;
const M = { izq: 46, der: 8, arr: 10, abajo: 24 };
const ANCHO = W - M.izq - M.der;
const ALTO = H - M.arr - M.abajo;

/** Tres marcas del eje vertical: 0, mitad y máximo (enteros, sin repetir). */
function marcas(max: number): number[] {
  return [...new Set([0, Math.round(max / 2), max])];
}

const yDe = (valor: number, max: number) => M.arr + ALTO - (valor / max) * ALTO;

function Eje({
  max,
  textoEje,
}: {
  max: number;
  textoEje: (v: number) => string;
}) {
  return (
    <g class="eje">
      {marcas(max).map((v) => (
        <g>
          <line
            x1={M.izq}
            x2={W - M.der}
            y1={yDe(v, max)}
            y2={yDe(v, max)}
            class="rejilla"
          />
          <text x={M.izq - 4} y={yDe(v, max) + 3} text-anchor="end">
            {textoEje(v)}
          </text>
        </g>
      ))}
    </g>
  );
}

/** Pie común: valor exacto del elemento pulsado. */
function Valor({ texto }: { texto: string | null }) {
  return (
    <p class="valor-grafico" aria-live="polite" data-test="valor-grafico">
      {texto ?? "Pulsa para ver el valor exacto."}
    </p>
  );
}

interface PropsMes {
  /** Letra de cada mes ("E", "F", ...). */
  etiquetas: string[];
  /** Nombre completo, para el valor exacto y la accesibilidad ("marzo de 2026"). */
  nombres: string[];
  textos: string[];
  textoEje: (v: number) => string;
  titulo: string;
}

function EtiquetasMes({ etiquetas }: { etiquetas: string[] }) {
  const paso = ANCHO / etiquetas.length;
  return (
    <g class="eje">
      {etiquetas.map((e, i) => (
        <text x={M.izq + paso * (i + 0.5)} y={H - 8} text-anchor="middle">
          {e}
        </text>
      ))}
    </g>
  );
}

/** Barras verticales, una por mes (6.4.1). */
export function GraficoBarras({
  valores,
  etiquetas,
  nombres,
  textos,
  textoEje,
  titulo,
}: PropsMes & { valores: number[] }) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(...valores, 1);
  const paso = ANCHO / valores.length;
  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        class="grafico"
        role="group"
        aria-label={titulo}
      >
        <Eje max={max} textoEje={textoEje} />
        <EtiquetasMes etiquetas={etiquetas} />
        {valores.map((v, i) => {
          const x = M.izq + paso * i;
          const y = yDe(v, max);
          return (
            <g>
              <rect
                x={x + paso * 0.18}
                y={y}
                width={paso * 0.64}
                height={M.arr + ALTO - y}
                class={sel === i ? "barra sel" : "barra"}
              />
              <rect
                x={x}
                y={M.arr}
                width={paso}
                height={ALTO + M.abajo}
                class="zona"
                role="button"
                tabIndex={0}
                aria-label={`${nombres[i]}: ${textos[i]}`}
                data-valor={textos[i]}
                onClick={() => setSel(i)}
                onKeyDown={(e) =>
                  (e.key === "Enter" || e.key === " ") && setSel(i)
                }
              />
            </g>
          );
        })}
      </svg>
      <Valor texto={sel === null ? null : `${nombres[sel]}: ${textos[sel]}`} />
    </>
  );
}

/** Línea de 12 meses; un mes sin dato no tiene punto y corta la línea (6.4.2). */
export function GraficoLinea({
  valores,
  etiquetas,
  nombres,
  textos,
  textoEje,
  titulo,
}: PropsMes & { valores: (number | null)[] }) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(...valores.map((v) => v ?? 0), 1);
  const paso = ANCHO / valores.length;
  const x = (i: number) => M.izq + paso * (i + 0.5);
  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        class="grafico"
        role="group"
        aria-label={titulo}
      >
        <Eje max={max} textoEje={textoEje} />
        <EtiquetasMes etiquetas={etiquetas} />
        {valores.map((v, i) => {
          const siguiente = valores[i + 1];
          return v !== null && siguiente !== undefined && siguiente !== null ? (
            <line
              x1={x(i)}
              y1={yDe(v, max)}
              x2={x(i + 1)}
              y2={yDe(siguiente, max)}
              class="linea"
            />
          ) : null;
        })}
        {valores.map((v, i) =>
          v === null ? null : (
            <g>
              <circle
                cx={x(i)}
                cy={yDe(v, max)}
                r={sel === i ? 6 : 4}
                class="punto"
              />
              <rect
                x={x(i) - paso / 2}
                y={M.arr}
                width={paso}
                height={ALTO + M.abajo}
                class="zona"
                role="button"
                tabIndex={0}
                aria-label={`${nombres[i]}: ${textos[i]}`}
                data-valor={textos[i]}
                onClick={() => setSel(i)}
                onKeyDown={(e) =>
                  (e.key === "Enter" || e.key === " ") && setSel(i)
                }
              />
            </g>
          ),
        )}
      </svg>
      <Valor texto={sel === null ? null : `${nombres[sel]}: ${textos[sel]}`} />
    </>
  );
}

export interface PuntoDibujo {
  valor: number;
  tipo: "vuelo" | "mantenimiento";
  texto: string;
  titulo: string;
}

/** Puntos unidos por una línea, en orden; el mantenimiento usa un marcador distinto (6.4.3). */
export function GraficoPuntos({
  puntos,
  textoEje,
  titulo,
}: {
  puntos: PuntoDibujo[];
  textoEje: (v: number) => string;
  titulo: string;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(...puntos.map((p) => p.valor), 1);
  const x = (i: number) =>
    puntos.length === 1
      ? M.izq + ANCHO / 2
      : M.izq + 6 + (i * (ANCHO - 12)) / (puntos.length - 1);
  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        class="grafico"
        role="group"
        aria-label={titulo}
      >
        <Eje max={max} textoEje={textoEje} />
        {puntos.map((p, i) => {
          const sig = puntos[i + 1];
          return sig ? (
            <line
              x1={x(i)}
              y1={yDe(p.valor, max)}
              x2={x(i + 1)}
              y2={yDe(sig.valor, max)}
              class="linea"
            />
          ) : null;
        })}
        {puntos.map((p, i) => (
          <g>
            {p.tipo === "vuelo" ? (
              <circle
                cx={x(i)}
                cy={yDe(p.valor, max)}
                r={sel === i ? 6 : 4}
                class="punto"
              />
            ) : (
              <rect
                x={x(i) - (sel === i ? 6 : 4)}
                y={yDe(p.valor, max) - (sel === i ? 6 : 4)}
                width={sel === i ? 12 : 8}
                height={sel === i ? 12 : 8}
                class="punto mant"
              />
            )}
            <rect
              x={x(i) - ANCHO / puntos.length / 2}
              y={M.arr}
              width={ANCHO / puntos.length}
              height={ALTO + M.abajo}
              class="zona"
              role="button"
              tabIndex={0}
              aria-label={`${p.titulo}: ${p.texto}`}
              data-valor={p.texto}
              data-tipo={p.tipo}
              onClick={() => setSel(i)}
              onKeyDown={(e) =>
                (e.key === "Enter" || e.key === " ") && setSel(i)
              }
            />
          </g>
        ))}
      </svg>
      <p class="leyenda">
        <span>
          <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
            <circle cx="5" cy="5" r="4" class="punto" />
          </svg>{" "}
          Vuelo
        </span>
        <span>
          <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
            <rect x="1" y="1" width="8" height="8" class="punto mant" />
          </svg>{" "}
          Mantenimiento
        </span>
      </p>
      <Valor
        texto={
          sel === null
            ? null
            : `${puntos[sel]!.titulo} · ${puntos[sel]!.tipo === "vuelo" ? "Vuelo" : "Mantenimiento"} · ${puntos[sel]!.texto}`
        }
      />
    </>
  );
}

export interface BarraH {
  etiqueta: string;
  valor: number;
  texto: string;
}

const FILA = 30;

/** Barras horizontales ordenadas, con el valor escrito al final de cada una (6.4.4). */
export function BarrasHorizontales({
  barras,
  titulo,
}: {
  barras: BarraH[];
  titulo: string;
}) {
  const max = Math.max(...barras.map((b) => b.valor), 1);
  const x0 = 68;
  const largo = W - x0 - 52;
  return (
    <svg
      viewBox={`0 0 ${W} ${barras.length * FILA + 8}`}
      class="grafico"
      role="group"
      aria-label={titulo}
    >
      {barras.map((b, i) => {
        const y = 4 + i * FILA;
        const ancho = Math.max((b.valor / max) * largo, 2);
        return (
          <g data-valor={b.texto} data-matricula={b.etiqueta}>
            <title>{`${b.etiqueta}: ${b.texto}`}</title>
            <text x={x0 - 6} y={y + 17} text-anchor="end" class="eje">
              {b.etiqueta}
            </text>
            <rect
              x={x0}
              y={y + 4}
              width={ancho}
              height={FILA - 12}
              class="barra"
            />
            <text x={x0 + ancho + 5} y={y + 17} class="eje">
              {b.texto}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Tarjeta con título para cada gráfico. */
export function Tarjeta({
  titulo,
  children,
}: {
  titulo: string;
  children: ComponentChildren;
}) {
  return (
    <section class="tarjeta">
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}

export function SinDatos() {
  return (
    <p class="sin-datos" role="status">
      Sin datos para mostrar
    </p>
  );
}
