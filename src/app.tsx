import { BitacoraDB } from "./data/db";
import { NuevoVuelo } from "./ui/pantallas/NuevoVuelo";

// Una sola base para toda la app. Las demás pantallas (lista, totales...) llegan
// en las iteraciones siguientes (ver PLAN.md).
const db = new BitacoraDB();

export function App() {
  return <NuevoVuelo db={db} />;
}
