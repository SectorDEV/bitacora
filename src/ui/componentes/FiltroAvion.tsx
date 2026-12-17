import { matriculas, type Filtro } from "../../domain/totales";
import type { Registro } from "../../domain/tipos";

interface Props {
  registros: Registro[];
  filtro: Filtro;
  alCambiar: (filtro: Filtro) => void;
}

/** Selector global por matrícula: "Todos" y cada matrícula en orden alfabético (SPEC 4). */
export function FiltroAvion({ registros, filtro, alCambiar }: Props) {
  if (registros.length === 0) return null;
  return (
    <label class="campo filtro">
      <span class="etiqueta">Avión</span>
      <select value={filtro ?? ""} onChange={(e) => alCambiar(e.currentTarget.value || null)}>
        <option value="">Todos</option>
        {matriculas(registros).map((m) => (
          <option value={m}>{m}</option>
        ))}
      </select>
    </label>
  );
}
