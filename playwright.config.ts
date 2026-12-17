import { defineConfig } from "@playwright/test";

// Las pruebas de extremo a extremo se ejecutan contra la versión compilada
// (`vite build` + `vite preview`), porque el service worker solo existe ahí.
export default defineConfig({
  testDir: "tests/e2e",
  use: {
    baseURL: "http://localhost:4173",
    // Pantalla de móvil, como pide el SPEC (360 px de ancho mínimo).
    viewport: { width: 360, height: 800 },
    locale: "es-ES",
  },
  webServer: {
    command: "npm run build && npm run preview -- --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
