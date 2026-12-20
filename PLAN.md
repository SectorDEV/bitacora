# Bitácora: plan de arquitectura e implementación

Plan técnico de la versión 1. El **qué** está en [SPEC.md](SPEC.md); aquí está el **cómo**. Los identificadores `CA-nn` son los criterios de aceptación del SPEC.

## 1. Stack

**Elegido: Vite + TypeScript + Preact + `vite-plugin-pwa`.**

| | A. Vite + TypeScript + Preact (elegida) | B. JavaScript puro sin compilación |
|---|---|---|
| Interfaz | Componentes con estado reactivo; el formulario recalcula en vivo | DOM manual |
| PWA | El plugin genera el service worker y la lista de archivos a cachear | Service worker escrito a mano |
| Tipos | TypeScript protege el modelo con campos opcionales según el tipo | Sin tipos |
| Gráficos | SVG propio como componentes | SVG propio con `createElementNS` |

Motivo: cuatro pantallas, un filtro compartido y un formulario con cálculo en vivo se resuelven mejor con una interfaz reactiva. No se usa ninguna librería de gráficos (SPEC 6.4: sin recursos externos).

Almacenamiento: **Dexie** (envoltorio de IndexedDB, decidido en la iteración 2 a petición del usuario) en lugar de IndexedDB directo.

Herramientas de prueba: **Vitest** (unitarios), **fake-indexeddb** (almacenamiento) y **Playwright** (extremo a extremo).

Versiones comprobadas el 2026-12-17 contra npm, con Node 24: Vite 8.4, `vite-plugin-pwa` 2.0, `@preact/preset-vite` 2.10, Preact 11.3, Vitest 5.1, TypeScript 7.0, Playwright 1.66, fake-indexeddb 6.2.

## 2. Estructura de carpetas

```
Bitacora/
├─ SPEC.md  PLAN.md
├─ index.html  package.json  tsconfig.json  vite.config.ts  playwright.config.ts
├─ public/                 iconos de la PWA
├─ src/
│  ├─ domain/              PURO: sin DOM, sin IndexedDB, sin Date global
│  │  ├─ tipos.ts          Registro, Avion, Filtro
│  │  ├─ tiempo.ts         "HH:mm" ↔ minutos, minutos → "h:mm"
│  │  ├─ cuentahoras.ts    décimas enteras ↔ texto, equivalente h:mm
│  │  ├─ calculos.ts       bloque, vuelo, cuentahoras y consumo por registro
│  │  ├─ formato.ts        textos mostrados: "1,4 h (1:24)", "17,7 L/h", "—"
│  │  ├─ totales.ts        agrupar por mes/año/total, aplicar filtro
│  │  ├─ validacion.ts     errores E1–E9 y aviso A1
│  │  ├─ formulario.ts     validación en vivo, cálculo y edición del formulario de vuelo
│  │  ├─ periodos.ts       desplazar mes y texto "marzo de 2026"
│  │  ├─ lista.ts          orden (más reciente primero) y datos de cada fila
│  │  ├─ graficos.ts       series de datos de los 4 gráficos
│  │  ├─ catalogo.ts       validar entradas del catálogo de aviones
│  │  ├─ csv.ts            exportar (SPEC 7.1)
│  │  ├─ importacion.ts    leer CSV, validar filas y duplicados (SPEC 7.4)
│  │  └─ copia.ts          JSON: crear, validar y fusionar
│  ├─ data/                IndexedDB con Dexie
│  │  ├─ db.ts (esquema y migraciones por versión)  repositorio.ts
│  ├─ ui/
│  │  ├─ pantallas/        Vuelos (hecha), EditorRegistro (vuelo y mantenimiento, hecha), Totales (hecha), Graficos (hecha), Ajustes (exportar y restaurar, hecha), Graficos, Ajustes
│  │  ├─ componentes/      FiltroAvion, Tarjeta, Grafico SVG...
│  │  └─ estado.ts         filtro global y año elegido
│  ├─ main.tsx  app.tsx
└─ tests/
   ├─ unit/                espejo de src/domain y src/data
   └─ e2e/                 alta-vuelo.spec.ts
```

**Regla de dependencias:** `domain` no importa nada del resto; `data` importa solo tipos de `domain`; `ui` usa ambos. Un test unitario comprueba que `domain` no importa `data` ni `ui`.

## 3. Modelo de datos y almacenamiento

- **Base** `bitacora`. La versión numérica de IndexedDB es la **versión del esquema**.
- **Almacenes**:
  - `registros`: clave `id`, con índices por `fecha` y `matricula`.
  - `aviones`: clave `matricula`.
  - `meta`: pares clave y valor (por ejemplo, el último avión usado).
- **Migraciones**: con Dexie, cada cambio de forma añade `db.version(n).stores(...).upgrade(...)` sin tocar las versiones anteriores; Dexie ejecuta las que faltan, desde la versión guardada hasta la actual.
  - **Cualquier** cambio en el modelo de datos sube la versión del esquema y lleva su migración, también al añadir un campo opcional. En ese caso la migración puede limitarse a rellenar el valor por defecto en los registros existentes.
  - La migración se ejecuta dentro de la transacción de `onupgradeneeded`.
  - Las migraciones son **síncronas**: dentro de `onupgradeneeded` la transacción se cierra si se espera a promesas ajenas a IndexedDB.
- **Formato de guardado**: como en el SPEC (`"10:00"`, `1234.5`, `28.0`), para que JSON y CSV sean legibles. Una única función convierte a **minutos y décimas enteras** al entrar en `domain` (con `Math.round`) y de vuelta al guardar.
- **Copia JSON**: su campo `version` sigue la misma numeración. Restaurar una copia antigua pasa por `migrarCopia()`, una función pura que reutiliza los pasos de migración.

## 4. Cálculos: funciones puras

Viven en `src/domain/`, con entrada y salida en datos simples:

```
bloqueMin(reg) → number | null    vueloMin(reg) → number | null   // null si falta una hora válida
cuentahorasDec(reg) → number      consumoLh(reg) → number | null   // null si bloque = 0
totales(registros, periodo, filtro) → Totales
validar(registro, hoy) → { errores, avisos }   // "hoy" se recibe como parámetro
```

La fecha de hoy se pasa como argumento (regla E7) para que los tests no dependan del reloj. La interfaz solo llama a estas funciones y da formato al resultado.

## 5. Estrategia de tests

- **Unitarios (Vitest).** Cada ejemplo y criterio numérico del SPEC es un caso:
  - Ejemplos 1, 2 y 3.
  - Límites de A1: diferencias de 5, 6 y 7 minutos.
  - `0:40 + 0:50 = 1:30`, bloque 0 y periodo sin registros.
  - Ida y vuelta del CSV (CA-30).
  - Migraciones con `fake-indexeddb`: base en la versión 1 con datos, abrir con la versión 2 y comprobar que no se pierde nada.
- **Extremo a extremo (Playwright)**, con un móvil de 390×844 contra `vite build` + `vite preview` (el service worker solo existe en la versión compilada):
  1. Abrir la app y pulsar "Nuevo".
  2. Rellenar el ejemplo 1 y comprobar el cálculo en vivo (`1:35`, `1:15`, `1,4 h (1:24)`, `17,7 L/h`) y el aviso A1.
  3. Guardar y ver el vuelo en la lista y el total de marzo.
  4. Recargar y comprobar que persiste.
  5. Cortar la red (`context.setOffline(true)`) y repetir la lectura.

Reglas de trabajo: antes de dar una iteración por terminada se ejecutan los tests y se muestra su salida. Cada iteración termina en un commit en español con formato convencional (`feat:`, `fix:`, `docs:`, `test:`).

## 6. Iteraciones

Estado: `[ ]` pendiente, `[x]` terminada.

| # | Estado | Iteración | Terminada cuando |
|---|---|---|---|
| 0 | [x] | Esqueleto: Vite, TypeScript, Preact, Vitest, Playwright, manifiesto y service worker | `npm test` pasa con un test trivial y `npm run build` genera la PWA |
| 1 | [x] | Dominio: tiempo, cuentahoras y cálculos por registro | CA-01, CA-02 y CA-12 pasan como unitarios |
| 2 | [x] | Dominio: totales y filtro | CA-03, CA-13, CA-14 y la lógica de CA-24 |
| 2b | [x] | Base con Dexie (esquema 1) y pantalla "Nuevo vuelo" con validación y cálculo en vivo (adelantada a petición del usuario; incluye A1 y E1–E8 del formulario) | Guardar un vuelo persiste y se propone el cuentahoras de inicio |
| 2c | [x] | Lista de vuelos, editar al tocar una fila, borrado con confirmación, botón "+" y estado vacío (adelantada a petición del usuario; la fila muestra fecha, vuelo, bloque y litros consumidos) | Crear, editar y borrar desde la lista |
| 2d | [x] | Pantalla Totales (Mes con flechas, Año y Total) con navegación inferior (adelantada a petición del usuario; CA-03 en pantalla) | Los totales de marzo de 2026 coinciden con el ejemplo 3 |
| 2e | [x] | Filtro global por avión en Vuelos y Totales (adelantado a petición del usuario; CA-24 en pantalla salvo los gráficos) | Con `EC-ABC` los totales de marzo coinciden con el ejemplo 3 |
| 2f | [x] | Mantenimientos: selector Vuelo/Mantenimiento en el editor, observaciones y edición desde la lista (adelantada a petición del usuario; CA-02 y CA-09) | Crear, editar y borrar un mantenimiento; el ejemplo 2 da `0:25`, `—`, `0,4 h (0:24)` y `14,4 L/h` |
| 3 | [ ] | Dominio: validaciones y avisos | CA-04 a CA-09, CA-07 y los límites de CA-23 |
| 4 | [ ] | Almacenamiento: IndexedDB, esquema 1, catálogo y migraciones | CA-11 y CA-17 a nivel de datos, y test de migración |
| 5 | [ ] | Lista y formulario con cálculo en vivo | El test E2E del alta de un vuelo pasa |
| 6 | [ ] | Totales y filtro global | CA-15 y CA-24 en pantalla |
| 7 | [x] | Gráficos | CA-25 a CA-29 |
| 8 | [x] | Exportar CSV, copia JSON y restaurar | CA-18 a CA-21 y CA-36 |
| 9 | [x] | Importar CSV | CA-30 a CA-35 |
| 10 | [x] | Pulido PWA: iconos, aviso de versión nueva, offline y E2E a 390×844 | CA-10 y CA-22 |
| 11 | [x] | Catálogo de aviones editable: añadir, renombrar y borrar en Ajustes (SPEC 6.5; adelantada a petición del usuario) | CA-17 en pantalla: borrar o renombrar no cambia los registros |
| 12 | [x] | Bloque Detalles (opcional) del formulario: tipo de vuelo, aeródromos y observaciones; ruta y tipo en la lista (SPEC 6.1 y 6.2; adelantada a petición del usuario) | CA-23: guardar, reabrir y ver `LECU → LEVS` en la lista; un aeródromo de 41 caracteres no se guarda |
| 13 | [x] | Captura rápida (petición «/iteracion 7» del usuario): Consumido opcional (el consumo medio solo cuenta el bloque de los registros con consumo), horas que se copian a las siguientes si siguen iguales, etiquetas «encendido» y «apagado», cuentahoras final = inicial + bloque (editable), «Campo base» en Ajustes y vuelo nuevo con tipo «local» y ese aeródromo de salida y llegada | Escribir el encendido rellena las demás horas; con 1234,5 y bloque 1:35 el cuentahoras final propuesto es 1236,1; guardar sin consumo muestra `—` |
| 14 | [x] | El campo base va en la copia JSON (petición del usuario): clave opcional `campoBase` (la versión de la copia sigue siendo 1); al restaurar se adopta solo si no hay uno propio y nunca se pisa el existente | Exportar con campo base `LECU`, restaurar en una base vacía y verlo en Ajustes; una copia antigua sin él sigue siendo válida |
| 15 | [x] | Despliegue en GitHub Pages (petición del usuario): workflow que en cada push a `main` ejecuta `npm ci`, `npm test` y `npm run build` y publica `dist` solo si pasan; ruta base y manifiesto en `/bitacora/` | Con Pages activado (Source: GitHub Actions), el push publica `https://<usuario>.github.io/bitacora/` y la app se instala y funciona sin conexión |
| 16 | [x] | Pizarra de notas manuscritas en el formulario (petición del usuario): lienzo largo en memoria, dedo dibuja y dos dedos desplazan, botón Borrar con confirmación y borrado al guardar el vuelo; sin cambios en IndexedDB | CA-37: dibujar, volver al formulario, reabrir y ver los trazos; guardar la borra |

Cobertura: los 36 criterios del SPEC están asignados a alguna iteración. CA-23 (campos opcionales del vuelo) se completa en la iteración 5 en pantalla y CA-16 (confirmar el borrado) en la iteración 5 también.

## 7. Decisiones tomadas

- Stack A, con Preact y sin librería de gráficos.
- Datos guardados con los valores legibles del SPEC; los enteros solo existen dentro de `domain`.
- El esqueleto se crea en la raíz de `Bitacora`, junto a `SPEC.md`.
- Playwright se incluye como dependencia desde la iteración 0. Los E2E usan el Chrome ya instalado (`channel: "chrome"`), así que no hace falta descargar su navegador (unos cientos de MB).

## 8. Pendiente tras la revisión completa (2026-12-17)

Tres revisores (cálculos, cumplimiento del SPEC y prueba en móvil) repasaron toda la app. Lo grave y lo medio tiene su plan aparte; aquí queda lo **leve**, sin hacer. Estado: `[ ]` pendiente.

- [ ] Los aeródromos no se pasan a mayúsculas al guardar (solo la matrícula, por SPEC 3.1): se guarda "lecu" y la lista muestra "lecu → —".
- [ ] Totales permite avanzar a meses y años futuros sin límite.
- [ ] Importar CSV: "travesia" sin tilde se rechaza con un mensaje genérico que no dice qué valores valen (`local`, `travesía`, `instrucción`, `otro`).
- [ ] Exportar CSV o JSON con 0 registros crea un archivo vacío y dice "creado con 0 registros" sin avisar.
- [ ] Gráfico "Horas por avión": una matrícula larga se corta por la izquierda.
- [ ] Tras importar o restaurar, el formulario nuevo no propone avión ni cuentahoras de inicio (el "último avión" solo se guarda al guardar un vuelo).
- [ ] CSV: un `\r\n` dentro de las observaciones vuelve como `\n` al importar (CA-30 pide valores idénticos), y un `\r` suelto no cuenta como salto de línea.
- [ ] CSV: un texto que empieza por `=`, `+`, `-` o `@` se exporta tal cual y Excel puede evaluarlo como fórmula. Decidir con el usuario: neutralizarlo rompería el ida y vuelta exacto de CA-30 salvo que la importación lo deshaga.
- [ ] `consumoDesde` devuelve negativos con litros o bloque negativos; hoy lo impide la validación, pero `consumoPorRegistro` los dibujaría. Proteger o documentar.
- [ ] El consumo medio sube con registros de bloque 0 (sus litros suman, sus minutos no). Es lo que dice el SPEC; anotar como decisión de diseño o preguntar.
- [ ] `validacion.ts` conserva el comentario de "versión parcial de la iteración 1" y un `validar()` que solo sirve para el orden de horas; el resto de reglas vive en `formulario.ts`. Actualizar el comentario o unificar, como prevé la sección 4.
- [ ] Columnas calculadas del CSV con registros inválidos (negativos o `NaN`); no ocurre con datos validados.
- [ ] `Graficos.tsx` evalúa `filtroVigente` con `registros=[]` en el primer render; sin efecto visible (la guarda lo evita).
- [ ] Tests de bordes que faltan: `00:00`–`00:00`, `23:59` como fin, `inicio = despegue`, `despegue = aterrizaje`; A1 con bloque 0; más de 30 registros con filtro y empates de hora; `desplazarMes` en bordes de año; 29/02; totales de más de 1000 h; `repostado_l` 0,0 frente a vacío en el ida y vuelta del CSV.
- [ ] Esta tabla de iteraciones está desactualizada: las iteraciones 3 a 6 figuran `[ ]` aunque su contenido está hecho, y la sección 2 menciona `ui/estado.ts` y una migración v1 a v2 con test que no existe (solo hay esquema 1).
- Nota (sin acción): el botón "Nuevo" es un "+" flotante, como se pidió; el SPEC dice "Nuevo". El CSV se exporta en orden cronológico ascendente, que el SPEC no fija.


### Resuelto de la revisión completa (2026-12-17)

Alta y medios corregidos: almacenamiento persistente (`main.tsx`), consumo L/h en la lista, editar sin reescribir catálogo ni último avión, restaurar JSON normaliza horas/matrícula/fecha, topes (999.999,9 h y 9.999,9 L), Atrás del móvil y «Volver» con confirmación si hay cambios, aviso sin conexión abajo, objetivos táctiles de 44 px (en los gráficos de línea la zona es la columna entera; en 30 puntos no cabe más), catálogo refrescado tras importar o restaurar, y pruebas E2E de navegación y borrado (CA-16). También con E2E: filtro compartido (CA-24), totales y gráficos sin conexión (CA-10, CA-29), «Sin datos», 360 px (CA-22) y restaurar JSON en pantalla.
