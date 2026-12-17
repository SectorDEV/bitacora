export type Pestana = "lista" | "totales";

const PESTANAS: { id: Pestana; texto: string }[] = [
  { id: "lista", texto: "Vuelos" },
  { id: "totales", texto: "Totales" },
];

/** Navegación inferior. Gráficos y Ajustes se añadirán en sus iteraciones. */
export function NavInferior({ activa, alCambiar }: { activa: Pestana; alCambiar: (p: Pestana) => void }) {
  return (
    <nav class="nav" aria-label="Secciones">
      {PESTANAS.map((p) => (
        <button type="button" class={p.id === activa ? "activa" : ""} aria-current={p.id === activa ? "page" : undefined} onClick={() => alCambiar(p.id)}>
          {p.texto}
        </button>
      ))}
    </nav>
  );
}
