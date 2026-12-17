// Genera los iconos de la PWA a partir de assets/icono-origen.webp.
// Usa el Chrome instalado (el mismo que las pruebas E2E). Ejecutar desde la raíz:
//   node scripts/generar-iconos.mjs
//
// El original es un cuadrado de esquinas redondeadas con las esquinas en blanco, así que:
//  - icon-192/512 ("any"): esquinas transparentes.
//  - apple-touch-icon: cuadrado opaco ampliado (iOS aplica su propia máscara).
//  - icon-maskable-512: fondo a sangre y la imagen dentro de la zona segura (~72 %).
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";

const origen = "data:image/webp;base64," + readFileSync("assets/icono-origen.webp").toString("base64");
const navegador = await chromium.launch({ channel: "chrome" });
const page = await navegador.newPage();

const iconos = await page.evaluate(async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();

  const lienzo = (tam) => {
    const c = document.createElement("canvas");
    c.width = c.height = tam;
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    return { c, g };
  };
  const recortar = (g, x, y, w, h, radio) => {
    g.beginPath();
    g.roundRect(x, y, w, h, radio);
    g.clip();
  };

  const cualquiera = (tam) => {
    const { c, g } = lienzo(tam);
    recortar(g, 0, 0, tam, tam, tam * 0.215); // esquinas transparentes, sin restos blancos
    const z = 1.01;
    g.drawImage(img, (tam - tam * z) / 2, (tam - tam * z) / 2, tam * z, tam * z);
    return c.toDataURL("image/png");
  };

  const aSangre = (tam) => {
    const { c, g } = lienzo(tam);
    const z = 1.14; // se pierden las esquinas blancas
    g.drawImage(img, (tam - tam * z) / 2, (tam - tam * z) / 2, tam * z, tam * z);
    return c.toDataURL("image/png");
  };

  /** Color medio de la franja exterior del original (azul oscuro, sin avión). */
  const colorDeBorde = () => {
    const m = document.createElement("canvas");
    m.width = m.height = 1;
    const g = m.getContext("2d");
    const franjas = [[160, 4, 704, 24], [160, 996, 704, 24], [4, 160, 24, 704], [996, 160, 24, 704]];
    let r = 0, gr = 0, b = 0;
    for (const [x, y, w, h] of franjas) {
      g.clearRect(0, 0, 1, 1);
      g.drawImage(img, x, y, w, h, 0, 0, 1, 1);
      const [pr, pg, pb] = g.getImageData(0, 0, 1, 1).data;
      r += pr; gr += pg; b += pb;
    }
    return `rgb(${Math.round(r / 4)},${Math.round(gr / 4)},${Math.round(b / 4)})`;
  };

  const maskable = (tam) => {
    const { c, g } = lienzo(tam);
    g.fillStyle = colorDeBorde();
    g.fillRect(0, 0, tam, tam);

    // La imagen (zona segura ~72 %) con el borde difuminado: se funde con el fondo, sin recuadro
    const z = 0.72;
    const lado = tam * z;
    const { c: capa, g: gc } = lienzo(tam);
    gc.drawImage(img, (tam - lado) / 2, (tam - lado) / 2, lado, lado);
    gc.globalCompositeOperation = "destination-in";
    gc.filter = `blur(${tam * 0.03}px)`;
    gc.fillStyle = "#000";
    const margen = tam * 0.045;
    gc.beginPath();
    gc.roundRect((tam - lado) / 2 + margen, (tam - lado) / 2 + margen, lado - 2 * margen, lado - 2 * margen, lado * 0.17);
    gc.fill();
    g.drawImage(capa, 0, 0);
    return c.toDataURL("image/png");
  };

  return {
    "icon-512.png": cualquiera(512),
    "icon-192.png": cualquiera(192),
    "apple-touch-icon.png": aSangre(180),
    "icon-maskable-512.png": maskable(512),
  };
}, origen);

for (const [nombre, dataUrl] of Object.entries(iconos)) {
  writeFileSync("public/" + nombre, Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log("public/" + nombre);
}
await navegador.close();
