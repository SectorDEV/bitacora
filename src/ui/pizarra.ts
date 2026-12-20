// Contenido de la pizarra (SPEC 6.2). Vive solo en memoria: no va a IndexedDB ni a las
// copias, y se pierde al recargar la app. Sobrevive a abrir y cerrar la pantalla y se
// vacía al guardar el vuelo o con el botón Borrar.

/** Punto del trazo: x en fracción del ancho (0–1) para no depender del tamaño de la pantalla; y en píxeles. */
export interface Punto {
  x: number;
  y: number;
}
export type Trazo = Punto[];

let trazos: Trazo[] = [];

export function trazosPizarra(): readonly Trazo[] {
  return trazos;
}

export function anadirTrazo(trazo: Trazo): void {
  if (trazo.length > 0) trazos = [...trazos, trazo];
}

export function borrarPizarra(): void {
  trazos = [];
}
