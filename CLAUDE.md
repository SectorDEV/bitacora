# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

`SPEC.md` define **qué** construir y `PLAN.md` **cómo**; su tabla de la sección 6 marca las iteraciones hechas. Si el código y el SPEC discrepan, manda el SPEC (la sección 11 lista decisiones confirmadas y supuestos). Cada criterio `CA-nn` del SPEC debe acabar siendo un test.

## Comandos

```bash
npm run dev                                       # desarrollo en :5173/bitacora/
npm test                                          # Vitest, una pasada
npx vitest run tests/unit/arquitectura.test.ts    # un solo archivo
npx vitest run -t "parte del nombre del test"     # un solo test por nombre
npm run typecheck                                 # tsc --noEmit
npm run build                                     # typecheck + vite build
npm run test:e2e                                  # Playwright (compila y sirve en :4173/bitacora/, móvil 390×844)
```

Trampas:

- El service worker solo existe en la versión compilada. Instalación y modo offline se prueban con `npm run build` + `npm run preview`, nunca con `dev`.
- Playwright usa el Chrome instalado en el equipo (`channel: "chrome"`), sin descargar nada. Sin Chrome, o para usar el Chromium de Playwright: `npx playwright install chromium` y `PW_NAVEGADOR=chromium npm run test:e2e`.
- Los tests E2E van de uno en uno (`workers: 1`): el de actualización modifica `dist/sw.js` para simular una versión nueva.
- El aviso "ya funciona sin conexión" se quita solo a los 6 s para no tapar el formulario; el de versión nueva espera al usuario.
- El service worker usa `registerType: "prompt"`: la app avisa y el usuario decide cuándo actualizar (`AvisoPwa.tsx`).
- Los iconos de la PWA se generan de `assets/icono-origen.webp` con `node scripts/generar-iconos.mjs` (usa el Chrome instalado): esquinas transparentes en los normales, cuadrado opaco para iOS y zona segura en el maskable. Si cambias la imagen, vuelve a ejecutarlo.
- La app se publica en `https://<usuario>.github.io/bitacora/`: Vite usa `base: "/bitacora/"` y el manifiesto (`id`, `start_url`, `scope`) la misma ruta, también en dev y en las pruebas E2E (rutas relativas, `page.goto("./")`). Despliegue: `.github/workflows/despliegue.yml` (tests, build y Pages en cada push a `main`). Requiere Settings > Pages > Source: GitHub Actions.
- No hay linter ni formateador.

## Decisiones que no se ven en el código

- **Dominio puro.** `src/domain/` no importa `data`, `ui` ni `preact`, y no usa `Date` global: la fecha de hoy entra como parámetro (regla E7). Lo comprueba `tests/unit/arquitectura.test.ts`.
- **Enteros dentro del dominio.** Duraciones en minutos enteros y cuentahoras en décimas enteras, para evitar coma flotante. Los datos guardados y los de JSON/CSV conservan el formato legible del SPEC (`"10:00"`, `1234.5`) y se convierten en un único punto con `Math.round`. Los totales se suman en minutos y se formatean al final (`0:40 + 0:50 = 1:30`).
- **Migraciones síncronas.** Dentro de `onupgradeneeded` la transacción se cierra si se espera a promesas ajenas a IndexedDB.
- **Un registro, dos tipos.** `vuelo` y `mantenimiento` comparten colección. Cada registro guarda su propia copia de `avion` y `matricula`; el catálogo de aviones es solo una ayuda y borrarlo no toca los registros.
- **Consumo medio** de un periodo = litros totales ÷ horas de bloque totales, **nunca** la media de los consumos por registro. El consumo horario se calcula siempre sobre el tiempo de **bloque**.
- **Mantenimientos** suman en bloque, cuentahoras y combustible, pero no en tiempo de vuelo.
- **Aviso A1:** compara cuentahoras con bloque en minutos enteros y salta con 6 minutos o más (el umbral se incluye). No bloquea el guardado.
- **Sin cruce de medianoche:** una hora final menor que la inicial es un error.
- **Filtro por avión** global e identificado por matrícula. Lo ignoran las exportaciones (CSV y JSON) y el gráfico de horas por avión.
- **Restaurar JSON** fusiona por `id` y omite los existentes. **Importar CSV** es todo o nada y detecta duplicados por contenido (`tipo`, `fecha`, `matricula`, `hora_inicio`, `hora_fin`), porque el CSV no lleva `id`.
- **CSV para Excel español:** separador `;`, decimal con coma, UTF-8 con BOM, saltos CRLF.

## Reglas

- Los tiempos se muestran siempre en `h:mm` (minutos con dos cifras). El cuentahoras se muestra en decimal con `h:mm` entre paréntesis, por ejemplo `1,4 h (1:24)`.
- El cuentahoras tiene un decimal, acepta `,` o `.` al escribirlo y se muestra con `,`. 0,1 h equivale exactamente a 6 minutos.
- Todos los cálculos viven en `src/domain/` y cada uno tiene tests.
- Cualquier cambio en el modelo de datos sube la versión del esquema de IndexedDB, con su migración.
- La interfaz está en español y se diseña primero para móvil (390 px de ancho), sin scroll horizontal desde 360 px.
- Todos los datos se quedan en el dispositivo; nunca se envían a ningún sitio, salvo cuando el usuario exporte un archivo.
