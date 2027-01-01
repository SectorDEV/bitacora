import type { FiltroTipo as Valor } from "../../domain/lista";

interface Props {
  filtro: Valor;
  alCambiar: (filtro: Valor) => void;
}

const OPCIONES: { valor: Valor; texto: string }[] = [
  { valor: "", texto: "Todos" },
  { valor: "local", texto: "Local" },
  { valor: "travesía", texto: "Travesía" },
  { valor: "instrucción", texto: "Instrucción" },
  { valor: "otro", texto: "Otro" },
  { valor: "sin-tipo", texto: "Sin tipo" },
  { valor: "mantenimiento", texto: "Mantenimiento" },
];

/** Selector de la lista por tipo de vuelo (solo afecta a la pantalla Vuelos). */
export function FiltroTipo({ filtro, alCambiar }: Props) {
  return (
    <label class="campo filtro-tipo">
      <span class="etiqueta">Tipo de vuelo</span>
      <select
        value={filtro}
        onChange={(e) => alCambiar(e.currentTarget.value as Valor)}
      >
        {OPCIONES.map((o) => (
          <option value={o.valor}>{o.texto}</option>
        ))}
      </select>
    </label>
  );
}
