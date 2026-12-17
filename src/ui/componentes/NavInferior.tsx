export type Pestana = "lista" | "totales" | "graficos" | "ajustes";

const PESTANAS: { id: Pestana; texto: string }[] = [
  { id: "lista", texto: "Vuelos" },
  { id: "totales", texto: "Totales" },
  { id: "graficos", texto: "Gráficos" },
  { id: "ajustes", texto: "Ajustes" },
];

/** Navegación inferior. Gráficos se añadirá en sus iteraciones. */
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
