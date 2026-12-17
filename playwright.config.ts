import { defineConfig } from "@playwright/test";

// Las pruebas de extremo a extremo se ejecutan contra la versión compilada
// (`vite build` + `vite preview`), porque el service worker solo existe ahí.
export default defineConfig({
  testDir: "tests/e2e",
  // De una en una: la prueba de actualización modifica dist/sw.js y no debe afectar a las demás.
  workers: 1,
  use: {
    // Con barra final: las rutas de las pruebas son relativas ("./") y quedan bajo /bitacora/.
    baseURL: "http://localhost:4173/bitacora/",
    // Móvil de 390×844, el ancho para el que se diseña la interfaz.
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    locale: "es-ES",
    // Usa el Chrome instalado en el equipo: no hace falta descargar el navegador de
    // Playwright. Con PW_NAVEGADOR=chromium se usa el suyo (`npx playwright install chromium`).
    ...(process.env.PW_NAVEGADOR === "chromium" ? {} : { channel: "chrome" }),
  },
  webServer: {
    command: "npm run build && npm run preview -- --port 4173 --strictPort",
    url: "http://localhost:4173/bitacora/",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
