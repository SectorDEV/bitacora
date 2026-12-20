import { useEffect, useRef, useState } from "preact/hooks";
import {
  anadirTrazo,
  borrarPizarra,
  trazosPizarra,
  type Trazo,
} from "../pizarra";

/** Alto del lienzo en píxeles CSS: unas cuatro pantallas de móvil. */
const ALTO = 3000;
const GROSOR = 3;

interface Props {
  /** Vuelve al formulario sin tocar el contenido. */
  alVolver: () => void;
}

function pintar(canvas: HTMLCanvasElement, trazos: readonly Trazo[]) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const ancho = canvas.clientWidth;
  const escala = canvas.width / ancho;
  ctx.setTransform(escala, 0, 0, escala, 0, 0);
  ctx.clearRect(0, 0, ancho, ALTO);
  ctx.lineWidth = GROSOR;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#0f172a";
  ctx.fillStyle = "#0f172a";
  for (const t of trazos) {
    const [primero, ...resto] = t;
    if (!primero) continue;
    if (resto.length === 0) {
      ctx.beginPath();
      ctx.arc(primero.x * ancho, primero.y, GROSOR / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(primero.x * ancho, primero.y);
    for (const p of resto) ctx.lineTo(p.x * ancho, p.y);
    ctx.stroke();
  }
}

export function Pizarra({ alVolver }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const zona = useRef<HTMLDivElement>(null);
  const [numTrazos, setNumTrazos] = useState(trazosPizarra().length);
  const [confirmando, setConfirmando] = useState(false);
  // Punteros activos (id → última posición vertical en pantalla). Un puntero dibuja; dos desplazan.
  const punteros = useRef(new Map<number, number>());
  const actual = useRef<Trazo | null>(null);

  function redibujar() {
    const c = lienzo.current;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(c.clientWidth * dpr);
    c.height = Math.round(ALTO * dpr);
    pintar(
      c,
      actual.current ? [...trazosPizarra(), actual.current] : trazosPizarra(),
    );
  }

  useEffect(() => {
    redibujar();
    window.addEventListener("resize", redibujar);
    return () => window.removeEventListener("resize", redibujar);
  }, []);

  function posicion(e: PointerEvent): { x: number; y: number } {
    const c = lienzo.current!;
    const r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: e.clientY - r.top };
  }

  function abandonarTrazo() {
    actual.current = null;
    redibujar();
  }

  function alPulsar(e: PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    lienzo.current?.setPointerCapture(e.pointerId);
    punteros.current.set(e.pointerId, e.clientY);
    if (punteros.current.size >= 2) {
      // Segundo dedo: era un gesto de desplazamiento, no un trazo.
      abandonarTrazo();
      return;
    }
    actual.current = [posicion(e)];
    redibujar();
  }

  function alMover(e: PointerEvent) {
    const previa = punteros.current.get(e.pointerId);
    if (previa === undefined) return;
    if (punteros.current.size >= 2) {
      // Dos dedos: la zona se desplaza lo que se mueve el primero (evita doble velocidad).
      const primero = punteros.current.keys().next().value;
      if (e.pointerId === primero && zona.current)
        zona.current.scrollTop -= e.clientY - previa;
      punteros.current.set(e.pointerId, e.clientY);
      return;
    }
    punteros.current.set(e.pointerId, e.clientY);
    const trazo = actual.current;
    if (!trazo) return;
    trazo.push(posicion(e));
    const c = lienzo.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || trazo.length < 2) return;
    // Solo se pinta el último tramo; el resto ya está en el lienzo.
    const ancho = c.clientWidth;
    const a = trazo[trazo.length - 2]!;
    const b = trazo[trazo.length - 1]!;
    ctx.beginPath();
    ctx.moveTo(a.x * ancho, a.y);
    ctx.lineTo(b.x * ancho, b.y);
    ctx.stroke();
  }

  function alSoltar(e: PointerEvent) {
    if (!punteros.current.delete(e.pointerId)) return;
    const trazo = actual.current;
    if (trazo && punteros.current.size === 0) {
      anadirTrazo(trazo);
      setNumTrazos(trazosPizarra().length);
    }
    actual.current = null;
  }

  function borrar() {
    borrarPizarra();
    setNumTrazos(0);
    setConfirmando(false);
    redibujar();
  }

  return (
    <div class="pizarra" role="dialog" aria-label="Pizarra">
      <header class="pizarra-barra">
        <button type="button" class="volver" onClick={alVolver}>
          ← Registro
        </button>
        <button
          type="button"
          class="borrar"
          onClick={() => setConfirmando(true)}
          disabled={numTrazos === 0}
        >
          Borrar
        </button>
      </header>
      {confirmando && (
        <section
          class="confirmacion"
          role="alertdialog"
          aria-label="Confirmar borrado de la pizarra"
        >
          <p>¿Borrar la pizarra? No se puede deshacer.</p>
          <div class="botones">
            <button type="button" onClick={() => setConfirmando(false)}>
              Cancelar
            </button>
            <button type="button" class="peligro" onClick={borrar}>
              Sí, borrar
            </button>
          </div>
        </section>
      )}
      <div class="pizarra-zona" ref={zona}>
        <canvas
          ref={lienzo}
          class="pizarra-lienzo"
          data-trazos={numTrazos}
          style={{ height: `${ALTO}px` }}
          onPointerDown={alPulsar}
          onPointerMove={alMover}
          onPointerUp={alSoltar}
          onPointerCancel={alSoltar}
        />
      </div>
      <p class="pizarra-ayuda">Un dedo escribe · dos dedos mueven la pizarra</p>
    </div>
  );
}
