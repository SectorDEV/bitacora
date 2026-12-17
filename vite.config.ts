import { defineConfig } from "vitest/config";
import preact from "@preact/preset-vite";
import { VitePWA } from "vite-plugin-pwa";

// La app se publica en GitHub Pages en https://<usuario>.github.io/bitacora/, de ahí la ruta base.
// Dev, preview y compilación usan la misma, para que lo que se prueba sea lo que se publica.
const BASE = "/bitacora/";

export default defineConfig({
  base: BASE,
  plugins: [
    preact(),
    VitePWA({
      // La app avisa ("Hay una versión nueva") y el usuario decide cuándo actualizar:
      // así no se recarga a mitad de rellenar un formulario.
      registerType: "prompt",
      includeAssets: ["apple-touch-icon.png"],
      manifest: {
        id: BASE,
        name: "Bitácora",
        short_name: "Bitácora",
        description: "Registro de vuelos y mantenimientos, sin conexión",
        lang: "es",
        start_url: BASE,
        scope: BASE,
        display: "standalone",
        orientation: "portrait",
        categories: ["productivity"],
        theme_color: "#1d4ed8",
        // Pantalla de arranque: el azul oscuro del icono
        background_color: "#13243c",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          // Icono aparte para "maskable": fondo a sangre y dibujo dentro de la zona segura.
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Todo el código y los iconos se guardan en la caché para funcionar offline.
        globPatterns: ["**/*.{js,css,html,png,svg,ico,webmanifest}"],
      },
    }),
  ],
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});
