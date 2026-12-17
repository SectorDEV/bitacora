import { render } from "preact";
import { App } from "./app";
import { AvisoPwa } from "./ui/componentes/AvisoPwa";
import "./ui/estilos.css";

render(
  <>
    <App />
    <AvisoPwa />
  </>,
  document.getElementById("app")!,
);
