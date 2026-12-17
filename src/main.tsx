import { render } from "preact";
import { App } from "./app";
import { AvisoPwa } from "./ui/componentes/AvisoPwa";
import "./ui/estilos.css";

// Pide al navegador que no borre la bitácora si falta espacio (SPEC 8). Solo existe en
// contextos seguros (https o localhost) y puede denegarse sin que pase nada grave.
void navigator.storage?.persist?.().catch(() => false);

render(
  <>
    <App />
    <AvisoPwa />
  </>,
  document.getElementById("app")!,
);
