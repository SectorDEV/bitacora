# Bitácora: especificación v1

## 1. Objetivo

Bitácora es una PWA para el móvil con la que un piloto registra sus vuelos y los encendidos de mantenimiento de su avión. La app calcula los tiempos y el consumo de cada anotación y muestra totales por mes, por año y globales.

Principios:

- **Offline total.** Funciona sin conexión después de la primera carga. No hay servidor ni cuentas.
- **Datos solo en el móvil.** Nada sale del dispositivo, salvo que el usuario exporte un archivo.
- **Exportación e importación.** CSV para abrir en Excel español (que también se puede importar de vuelta), y copia de seguridad en JSON que se puede restaurar.
- **Idioma.** La interfaz está en español.

## 2. Convenciones

| Concepto | Formato |
|---|---|
| Hora | `HH:mm`, 24 h, hora local del móvil (`00:00` a `23:59`) |
| Duración | `h:mm` (ej. `1:35`; los minutos siempre con dos cifras) |
| Cuentahoras | Decimal con **1 decimal** (ej. `1234,5`); se acepta `,` o `.` al escribir y se muestra con `,` |
| Equivalente de cuentahoras | `h:mm`, donde 0,1 h = 6 min exactos (ej. `1,4 h = 1:24`) |
| Litros | Decimal con hasta 1 decimal, mayor o igual que 0 |
| Consumo horario | Litros por hora, con 1 decimal (ej. `17,7 L/h`) |
| Fecha (interfaz) | `dd/mm/aaaa` |
| Fecha (archivos) | `AAAA-MM-DD` |

Regla de implementación: las duraciones se manejan en **minutos enteros** y el cuentahoras en **décimas enteras**. Así no hay errores de coma flotante al sumar. Los totales se suman en minutos y después se formatean (`0:40 + 0:50 = 1:30`, no `0:90`).

## 3. Modelo de datos

Hay una sola colección de **registros**. Cada registro tiene un `tipo`: `vuelo` o `mantenimiento`.

### 3.1 Registro

| Campo | Vuelo | Mantenimiento | Notas |
|---|---|---|---|
| `id` | sí | sí | UUID generado al crear; no cambia nunca |
| `tipo` | `vuelo` | `mantenimiento` | |
| `fecha` | obligatorio | obligatorio | |
| `avion` | obligatorio | obligatorio | Modelo (texto) |
| `matricula` | obligatorio | obligatorio | Se guarda en mayúsculas y sin espacios en los extremos |
| `tipoVuelo` | opcional | no existe | Uno de: `local`, `travesía`, `instrucción`, `otro`. Vacío si no se elige |
| `aerodromoSalida` | opcional | no existe | Texto libre, hasta 40 caracteres (ej. `LECU`) |
| `aerodromoLlegada` | opcional | no existe | Texto libre, hasta 40 caracteres |
| `repostadoL` | **opcional** | no existe | Vacío significa "sin repostaje" y cuenta como 0 en los totales |
| `horaInicio` | obligatorio | obligatorio | |
| `cuentahorasInicio` | obligatorio | obligatorio | |
| `horaDespegue` | obligatorio | no existe | |
| `horaAterrizaje` | obligatorio | no existe | |
| `aterrizajes` | obligatorio (al guardar) | no existe | Entero de 1 a 99. Un vuelo nuevo propone `1`. Los vuelos anteriores a la v2 del esquema no lo tienen y quedan **en blanco** hasta que se complete: no se inventa ningún valor |
| `horaFin` | obligatorio | obligatorio | |
| `cuentahorasFin` | obligatorio | obligatorio | |
| `consumidoL` | obligatorio | obligatorio | Lo escribe el usuario |
| `observaciones` | opcional | opcional | Texto libre, hasta 500 caracteres. En un mantenimiento describe qué se comprobó |
| `creadoEn`, `actualizadoEn` | sí | sí | Marcas de tiempo de sistema |

El registro guarda **su propia copia** de `avion` y `matricula`. No es una referencia al catálogo.

Los campos `tipoVuelo`, `aerodromoSalida`, `aerodromoLlegada` y `observaciones` son informativos: no intervienen en ningún cálculo ni total. Los textos se guardan sin espacios en los extremos y un texto vacío se guarda como "sin valor".

### 3.2 Catálogo de aviones

Lista de pares `{avion, matricula}` para elegir con rapidez. No hay dos entradas con la misma matrícula.

- Al registrar una anotación, el usuario elige del catálogo o escribe un avión nuevo. El avión nuevo se añade solo al catálogo al guardar.
- La aplicación recuerda el último avión utilizado y lo muestra por defecto para el próximo vuelo.
- Borrar o renombrar una entrada del catálogo **no modifica** los registros ya guardados.

### 3.3 Copia JSON

```json
{
  "app": "bitacora",
  "version": 1,
  "exportadoEn": "2026-03-21T10:00:00Z",
  "aviones": [{ "avion": "Cessna 172", "matricula": "EC-ABC" }],
  "registros": [{ "id": "...", "tipo": "vuelo", "fecha": "2026-03-14" }]
}
```

El ejemplo de `registros` está abreviado; la copia real incluye todos los campos de cada registro.

## 4. Cálculos

Para cada registro:

| Medida | Fórmula | Se aplica a |
|---|---|---|
| Tiempo de bloque | `horaFin − horaInicio` | vuelo y mantenimiento |
| Tiempo de vuelo | `horaAterrizaje − horaDespegue` | solo vuelo |
| Horas de cuentahoras | `cuentahorasFin − cuentahorasInicio` | vuelo y mantenimiento |
| Equivalente h:mm | `horas de cuentahoras × 60` minutos | vuelo y mantenimiento |
| Consumo horario | `consumidoL ÷ (tiempo de bloque en horas)` | vuelo y mantenimiento |

Si el tiempo de bloque es 0, el consumo horario se muestra como `—`. Nunca hay división por cero.

### Ejemplo 1: vuelo

| Dato | Valor |
|---|---|
| Fecha | 14/03/2026 |
| Inicio, despegue, aterrizaje, fin | 10:00, 10:12, 11:27, 11:35 |
| Cuentahoras inicio y fin | 1234,5 y 1235,9 |
| Repostado | 40,0 L |
| Consumido | 28,0 L |

Resultado:

- Tiempo de bloque: `11:35 − 10:00 = 1:35` (95 min).
- Tiempo de vuelo: `11:27 − 10:12 = 1:15` (75 min).
- Cuentahoras: `1235,9 − 1234,5 = 1,4 h`, que equivale a `1:24`.
- Consumo horario: `28,0 ÷ (95/60) = 17,684…`, que se muestra como **17,7 L/h**.

### Ejemplo 2: mantenimiento

| Dato | Valor |
|---|---|
| Fecha | 20/03/2026 |
| Inicio y fin | 09:00 y 09:25 |
| Cuentahoras inicio y fin | 1235,9 y 1236,3 |
| Consumido | 6,0 L |

Resultado:

- Tiempo de bloque: `0:25`.
- Tiempo de vuelo: no aplica (se muestra `—`).
- Cuentahoras: `0,4 h`, que equivale a `0:24`.
- Consumo horario: `6,0 ÷ (25/60) = 14,4 L/h`.

### Totales por periodo

Un registro pertenece al mes y al año de su `fecha`. Para cada periodo (mes, año, total):

| Total | Cálculo |
|---|---|
| Nº de vuelos y nº de mantenimientos | Recuento por tipo |
| Tiempo de bloque | Suma de bloques de **todos** los registros (vuelos y mantenimientos) |
| Tiempo de vuelo | Suma de tiempos de vuelo (solo los vuelos lo tienen) |
| Aterrizajes | Suma de `aterrizajes` de los vuelos (un vuelo sin dato no suma) |
| Cuentahoras | Suma de décimas de **todos** los registros, con su equivalente h:mm |
| Litros repostados | Suma de `repostadoL` (vacío cuenta 0) |
| Litros consumidos | Suma de `consumidoL` de todos los registros |
| Consumo medio | `litros consumidos ÷ tiempo de bloque total en horas`. **No** es la media de los consumos de cada registro |

Si el periodo no tiene registros, los totales son 0 y el consumo medio es `—`.

### Ejemplo 3: totales de marzo de 2026

Con los ejemplos 1 y 2:

| Total | Valor |
|---|---|
| Vuelos / mantenimientos | 1 / 1 |
| Tiempo de bloque | `1:35 + 0:25 = 2:00` |
| Tiempo de vuelo | `1:15` |
| Cuentahoras | `1,4 + 0,4 = 1,8 h` (equivale a `1:48`) |
| Litros repostados | 40,0 |
| Litros consumidos | `28,0 + 6,0 = 34,0` |
| Consumo medio | `34,0 ÷ 2,0 = 17,0 L/h` |

### Filtro por avión

Un único filtro **global** restringe los registros que se usan en la lista, los totales y los gráficos 6.4.1 a 6.4.3.

- Opciones: `Todos` y cada matrícula distinta que aparezca en los registros, en orden alfabético. El filtro identifica al avión por su **matrícula**.
- El selector aparece arriba en las pantallas Vuelos, Totales y Gráficos. Cambiarlo en una pantalla lo cambia en las demás.
- Al abrir la app el filtro vuelve a `Todos`; no se guarda entre sesiones. Si la matrícula filtrada se queda sin registros (por ejemplo, al borrarlos), el filtro vuelve a `Todos`.
- El gráfico 6.4.4 (horas por avión) **ignora** el filtro, porque su objetivo es comparar aviones.
- La copia JSON **ignora** siempre el filtro y contiene todos los registros. El CSV tampoco usa este filtro: tiene sus propias opciones de avión y fechas en Ajustes (7.1).
- Los cálculos de la sección "Totales por periodo" se aplican igual, solo sobre los registros filtrados.

## 5. Validaciones

Los **errores** bloquean el guardado y se muestran junto al campo. Los **avisos** no lo bloquean.

### Errores

| Código | Regla |
|---|---|
| E1 | Falta un campo obligatorio de su tipo |
| E2 | Una hora no tiene formato `HH:mm` válido |
| E3 | Vuelo: no se cumple `horaInicio ≤ horaDespegue < horaAterrizaje ≤ horaFin` |
| E4 | Mantenimiento: no se cumple `horaInicio < horaFin` |
| E5 | `cuentahorasFin < cuentahorasInicio` |
| E6 | Cuentahoras con más de 1 decimal o negativo. Litros negativos o con más de 1 decimal |
| E7 | La fecha no es válida o es posterior a hoy |
| E8 | Matrícula o avión vacíos |
| E9 | Un aeródromo supera 40 caracteres, las observaciones superan 500, o el tipo de vuelo no es uno de los permitidos |
| E10 | Vuelo sin `aterrizajes`, o con un valor que no es un entero de 1 a 99. Al restaurar un JSON o importar un CSV, vacío es válido (vuelos antiguos); un valor escrito se valida igual |

Los vuelos **no cruzan la medianoche**. Si la hora final es menor que la inicial, se aplica E3 o E4 y el mensaje lo explica.

### Avisos

| Código | Regla |
|---|---|
| A1 | La diferencia absoluta entre el equivalente en minutos de las horas de cuentahoras y el tiempo de bloque en minutos es de **6 minutos o más**. Son mediciones independientes, así que solo se avisa |

El mensaje de A1 indica ambos valores y la diferencia en minutos. El umbral (6 minutos, igual a 0,1 h de cuentahoras) es fijo en la versión 1. La comparación se hace en minutos enteros y el umbral **se incluye**: una diferencia de exactamente 6 minutos produce el aviso.

## 6. Pantallas

Navegación inferior con cuatro pestañas: Vuelos, Totales, Gráficos y Ajustes. El formulario se abre con el botón "Nuevo" de la pestaña Vuelos. El filtro por avión de la sección 4 aparece arriba en Vuelos, Totales y Gráficos.

### 6.1 Vuelos (lista)

- Los registros que cumplen el filtro, de más reciente a más antiguo (por fecha y luego por hora de inicio).
- Cada fila es una **ficha con todos los datos registrados**: fecha, matrícula y avión; tipo (vuelo o mantenimiento); ruta y tipo de vuelo (ej. `LECU → LEVS · travesía`); horas de encendido y apagado y, en un vuelo, de despegue (🛫) y aterrizaje (🛬); cuentahoras inicial → final con su diferencia; tiempo de vuelo, bloque, aterrizajes (`—` si falta) y consumo horario; litros repostados y consumidos; y observaciones (recortadas a 2 líneas). Lo que está vacío no se muestra y un mantenimiento no lleva despegue, aterrizaje, aterrizajes ni repostado.
- Selector **Tipo de vuelo** bajo el de avión: Todos, local, travesía, instrucción, otro, Sin tipo (vuelos sin tipo) y Mantenimiento. Se combina con el filtro de avión, solo afecta a esta lista (no a Totales, Gráficos ni exportaciones) y vuelve a Todos al reabrir la app. Sin coincidencias: «Ningún registro coincide con el filtro».
- Pulsar una fila abre el formulario para editarla.
- Borrar pide confirmación y no se puede deshacer.
- Botón destacado "Nuevo" que abre el formulario.
- Lista vacía: mensaje con la acción "Registrar el primer vuelo".

### 6.2 Formulario

- Selector de tipo arriba: **Vuelo** o **Mantenimiento**. Cambiarlo cambia los campos visibles.
- Selector de avión del catálogo, con opción de escribir uno nuevo.
- Bloque **Detalles (opcional)**, plegado por defecto. En un vuelo contiene: tipo de vuelo (selector), aeródromo de salida, aeródromo de llegada y observaciones. En un mantenimiento contiene solo las observaciones.
- Los campos de hora usan el selector de hora del móvil. Los de litros y cuentahoras usan teclado numérico.
- **Cálculo en vivo**: mientras se escribe, se muestran bloque, vuelo, cuentahoras (con equivalente h:mm) y consumo horario.
- Los errores aparecen junto al campo y los avisos en un bloque aparte.
- Guardar vuelve a la lista.
- **Pizarra** (solo en memoria): un botón "Pizarra" en el formulario abre una pantalla en blanco, de unos 3000 px de alto, para anotar a mano (QNH, código de transponder, etc.). Con un dedo (o ratón o lápiz) se dibuja; con dos dedos se desplaza arriba y abajo. El botón "← Registro" vuelve al formulario sin perder nada, y desde él se puede reabrir la pizarra con su contenido. El botón "Borrar" de la pizarra pide confirmación y la deja en blanco. También se borra al **guardar** el vuelo. Salir sin guardar no la borra. Atrás en el móvil cierra la pizarra y vuelve al formulario. Su contenido no se guarda en IndexedDB, ni va a las copias o exportaciones, y se pierde si se recarga o cierra la app.

### 6.3 Totales

- Selector **Mes / Año / Total**, con flechas para cambiar de mes o de año.
- Muestra todos los totales de la sección 4.

### 6.4 Gráficos

Cuatro gráficos apilados en tarjetas. Se dibujan dentro de la app, sin librerías ni recursos externos, y funcionan sin conexión. Al pulsar un punto o una barra se muestra su valor exacto (duraciones en `h:mm`, cuentahoras en decimal con su equivalente `h:mm`). Sin datos para mostrar, la tarjeta muestra "Sin datos para mostrar".

**6.4.1 Horas por mes.** Barras de los 12 meses del año elegido, con flechas para cambiar de año. Un selector elige la serie: **Bloque** (por defecto), **Vuelo** o **Cuentahoras**. Usa las mismas sumas que la pantalla Totales. Respeta el filtro.

**6.4.2 Consumo medio por mes.** Línea de los 12 meses del año elegido. Cada punto es el consumo medio del mes (litros consumidos entre horas de bloque del mes). Los meses sin registros no tienen punto. Respeta el filtro.

**6.4.3 Consumo por registro.** Puntos unidos por una línea con el consumo horario de los **últimos 30 registros**, en orden de fecha y hora de inicio. Los mantenimientos usan un marcador distinto al de los vuelos. Los registros con bloque 0 no se dibujan. Respeta el filtro.

**6.4.4 Horas por avión.** Barras horizontales con el tiempo de bloque total de cada matrícula, de todos los registros, ordenadas de mayor a menor. Ignora el filtro.

### 6.5 Ajustes y datos

- Catálogo de aviones: añadir, renombrar y borrar.
- **Exportar CSV.**
- **Importar CSV.**
- **Crear copia JSON.**
- **Restaurar copia JSON.**
- **Borrar todos los registros.** Botón rojo en la sección "Borrar datos". Al pulsarlo se despliega una confirmación que avisa de que no se puede deshacer y recomienda crear antes una copia JSON; el botón "Borrar todo" solo se habilita al escribir `BORRAR` (sin distinguir mayúsculas). Borra todos los registros (vuelos y mantenimientos) y **conserva** el catálogo de aviones y el campo base. Informa de cuántos registros se han borrado.
- Aviso visible de que los datos solo están en este móvil y de que borrar los datos del navegador o desinstalar la app los elimina.

## 7. Exportación y copia

### 7.1 CSV (Excel español)

- Separador `;`, decimal con coma, codificación UTF-8 **con BOM**, saltos de línea CRLF.
- Un archivo con una fila por registro, con cabecera.
- En Ajustes > Exportar se puede limitar por **fecha** (Desde y Hasta, ambas inclusivas y opcionales) y por **avión** (Todos o una matrícula). Sin elegir nada exporta todos los registros. Si Desde es posterior a Hasta se muestra un error y no se exporta. Las opciones no se guardan entre sesiones y no afectan a la copia JSON.
- Los textos con `;`, comillas o saltos de línea van entre comillas dobles, y las comillas internas se duplican.
- No aplica el filtro global por avión de las pantallas.
- Columnas, en este orden: `tipo`, `fecha`, `avion`, `matricula`, `tipo_vuelo`, `aerodromo_salida`, `aerodromo_llegada`, `repostado_l`, `hora_inicio`, `cuentahoras_inicio`, `hora_despegue`, `hora_aterrizaje`, `hora_fin`, `cuentahoras_fin`, `aterrizajes`, `consumido_l`, `tiempo_bloque`, `tiempo_vuelo`, `horas_cuentahoras`, `cuentahoras_hmm`, `consumo_lh`, `observaciones`.
- Los campos que no aplican al tipo quedan vacíos.
- Nombre de archivo: `bitacora-AAAA-MM-DD.csv`.

### 7.2 Copia JSON

- Un archivo con el formato de la sección 3.3.
- Nombre de archivo: `bitacora-copia-AAAA-MM-DD.json`.

### 7.3 Restaurar (fusionar)

- Se valida primero el archivo completo. Si no es válido, se muestra un error y **no cambia ningún dato**.
- Fusionar significa: se añaden los registros cuyo `id` no existe y se **omiten** los que ya existen. No se modifica ningún registro existente.
- Los aviones nuevos del archivo se añaden al catálogo.
- Al terminar se informa de cuántos registros se añadieron y cuántos se omitieron.

### 7.4 Importar CSV

Sirve para cargar vuelos antiguos o recuperar un CSV exportado por la app. Solo se acepta el formato de la sección 7.1.

**Lectura del archivo**

- Separador `;`, con o sin BOM, saltos de línea CRLF o LF.
- Las columnas se identifican por el **nombre de la cabecera**, en cualquier orden. Las columnas desconocidas se ignoran.
- Las columnas calculadas (`tiempo_bloque`, `tiempo_vuelo`, `horas_cuentahoras`, `cuentahoras_hmm`, `consumo_lh`) se ignoran y se **recalculan**.
- Deben existir estas columnas: `tipo`, `fecha`, `avion`, `matricula`, `hora_inicio`, `cuentahoras_inicio`, `hora_despegue`, `hora_aterrizaje`, `hora_fin`, `cuentahoras_fin`, `consumido_l`. Son opcionales: `tipo_vuelo`, `aerodromo_salida`, `aerodromo_llegada`, `repostado_l`, `aterrizajes` y `observaciones`. Si falta una columna obligatoria, se muestra un error con su nombre.
- Se aceptan fechas `AAAA-MM-DD` y `dd/mm/aaaa`, horas `HH:mm` y `H:mm`, y decimales con coma o con punto. Así se admite un CSV reabierto y guardado en Excel.
- El valor de `tipo` es `vuelo` o `mantenimiento`, sin distinguir mayúsculas.

**Validación (todo o nada)**

- Cada fila se valida con las reglas E1 a E9 de su tipo. Los avisos no bloquean.
- Si alguna fila tiene errores, **no se importa ninguna** y se muestra la lista de errores con el número de línea, la columna y el motivo (los primeros 20 como máximo). Los datos existentes no cambian.

**Duplicados por contenido**

- Una fila es duplicado si coincide con un registro ya existente, o con una fila anterior del mismo archivo, en los cinco campos: `tipo`, `fecha`, `matricula`, `hora_inicio` y `hora_fin`.
- Los duplicados se **omiten**. No se modifica ningún registro existente.

**Resultado**

- Cada fila importada recibe un `id` nuevo y las marcas de tiempo del momento de la importación.
- Los aviones nuevos (por matrícula) se añaden al catálogo.
- Al terminar se informa de cuántos registros se añadieron y cuántos se omitieron.

## 8. Requisitos no funcionales

- **Instalable** en la pantalla de inicio del móvil.
- **Offline**: tras la primera carga, todo funciona en modo avión.
- **Persistencia**: los datos sobreviven a cerrar y reabrir la app. La app solicita almacenamiento persistente al navegador.
- **Diseño móvil primero**: se usa en vertical con un ancho de 360 px o más, sin desplazamiento horizontal.
- **Sin dependencias de red** en tiempo de uso: no hay analítica, fuentes ni scripts externos.

## 9. Criterios de aceptación

Cada criterio se puede comprobar a mano.

| Id | Criterio |
|---|---|
| CA-01 | Con los datos del ejemplo 1, el formulario muestra bloque `1:35`, vuelo `1:15`, cuentahoras `1,4 h (1:24)` y consumo `17,7 L/h` |
| CA-02 | Con los datos del ejemplo 2, se muestra bloque `0:25`, vuelo `—`, cuentahoras `0,4 h (0:24)` y consumo `14,4 L/h` |
| CA-03 | Con los ejemplos 1 y 2 guardados, el total de marzo de 2026 coincide con la tabla del ejemplo 3 |
| CA-04 | Un vuelo con `horaFin` menor que `horaInicio` no se guarda y se muestra E3 |
| CA-05 | Un vuelo con `horaAterrizaje` igual o menor que `horaDespegue` no se guarda |
| CA-06 | Un registro con `cuentahorasFin` menor que `cuentahorasInicio` no se guarda |
| CA-07 | Aviso A1 (umbral de 6 minutos, incluido), con bloque de `1:35` (95 min): cuentahoras `1,4 h` (84 min, diferencia 11) **sí** avisa; `1,5 h` (90 min, diferencia 5) **no** avisa; `1,7 h` (102 min, diferencia 7) **sí** avisa. Con bloque de `1:30` (90 min) y `1,4 h` (84 min, diferencia exacta de 6) **sí** avisa. En todos los casos el registro se puede guardar. El ejemplo 1 muestra el aviso y el ejemplo 2 (diferencia de 1 minuto) no |
| CA-08 | Un vuelo sin repostado se guarda, y suma 0 en litros repostados. Un vuelo sin hora de despegue no se guarda |
| CA-09 | Un mantenimiento se guarda sin despegue, aterrizaje ni repostado, y admite observaciones |
| CA-10 | En modo avión se puede abrir la app, crear, editar y borrar registros, y ver los totales |
| CA-11 | Tras cerrar y reabrir la app, los registros y el catálogo siguen ahí |
| CA-12 | Con bloque 0 el consumo horario se muestra `—` sin error. Un periodo sin registros muestra totales 0 y consumo medio `—` |
| CA-13 | Al sumar `0:40` y `0:50` el total muestra `1:30` |
| CA-14 | El consumo medio de un periodo es litros totales entre horas de bloque totales, y no la media de los consumos individuales |
| CA-15 | Cambiar la fecha de un registro lo mueve entre meses en la pantalla Totales |
| CA-16 | Borrar un registro pide confirmación, y los totales se recalculan al confirmar |
| CA-17 | Un avión escrito nuevo al guardar aparece en el catálogo. Borrarlo del catálogo no cambia los registros existentes |
| CA-18 | El CSV se abre en Excel español con doble clic, con columnas separadas, decimales con coma y acentos correctos. Tiene una fila por registro más la cabecera |
| CA-19 | Exportar JSON, borrar todos los datos y restaurar deja los registros idénticos a los originales |
| CA-20 | Restaurar dos veces el mismo JSON informa de `0 añadidos` en la segunda vez y no duplica registros |
| CA-21 | Restaurar un archivo que no es una copia válida muestra un error y no cambia ningún dato |
| CA-22 | La app se puede instalar en la pantalla de inicio y se ve sin scroll horizontal con 360 px de ancho |
| CA-23 | Un vuelo se guarda con tipo `travesía`, salida `LECU`, llegada `LEVS` y observaciones. Al reabrirlo para editar, esos datos siguen ahí, la lista muestra `LECU → LEVS` y el CSV y el JSON los incluyen. Un vuelo sin esos datos también se guarda. Un aeródromo de 41 caracteres no se guarda |
| CA-24 | Con el ejemplo 1 (matrícula `EC-ABC`) y otro registro de `EC-XYZ`: al elegir `EC-ABC`, la lista, los totales y los gráficos 6.4.1 a 6.4.3 muestran solo sus registros; el gráfico 6.4.4 sigue mostrando ambos aviones. Elegir `Todos` lo restablece. Cambiar el filtro en una pantalla lo cambia en las otras. Al reabrir la app el filtro es `Todos` |
| CA-25 | Con los ejemplos 1 y 2, el gráfico de horas por mes de marzo de 2026 muestra `2:00` en la serie Bloque, `1:15` en Vuelo y `1,8 h (1:48)` en Cuentahoras |
| CA-26 | Con los ejemplos 1 y 2, el gráfico de consumo medio por mes muestra `17,0 L/h` en marzo de 2026, y los meses sin registros no tienen punto |
| CA-27 | El gráfico de consumo por registro muestra `17,7` para el ejemplo 1 y `14,4` para el ejemplo 2, con un marcador distinto para el mantenimiento. Un registro con bloque 0 no aparece |
| CA-28 | El gráfico de horas por avión muestra el tiempo de bloque total de cada matrícula, ordenado de mayor a menor |
| CA-29 | Los cuatro gráficos se dibujan en modo avión. Sin registros, cada uno muestra "Sin datos para mostrar" |
| CA-30 | Exportar un CSV, borrar todos los datos e importar ese CSV deja los mismos registros (mismos valores en todos los campos, salvo `id` y marcas de tiempo) y los mismos totales |
| CA-31 | Importar dos veces el mismo CSV informa de `0 añadidos` en la segunda vez y no duplica registros |
| CA-32 | Un CSV con `hora_fin` menor que `hora_inicio` en la línea 5 muestra un error con la línea y el motivo, y no importa ninguna fila, ni siquiera las válidas |
| CA-33 | Un CSV con fechas `14/03/2026`, horas `9:00` y decimales con punto se importa correctamente |
| CA-34 | Un CSV cuyas columnas calculadas tienen valores incorrectos se importa igualmente, y los valores mostrados en la app son los recalculados |
| CA-35 | Un CSV sin la columna `matricula` muestra un error que nombra la columna y no importa nada |
| CA-36 | Con un filtro de avión activo, exportar el CSV y la copia JSON incluye todos los registros |
| CA-37 | En el formulario, el botón Pizarra abre una pantalla en blanco donde se dibuja con el dedo; "← Registro" vuelve al formulario con los datos intactos y reabrir la pizarra muestra los trazos. "Borrar" pide confirmación y la deja en blanco. Guardar el vuelo la borra; volver sin guardar no. Recargar la app la deja en blanco |
| CA-38 | El campo Aterrizajes aparece después del cuentahoras de fin, solo en un vuelo, y propone `1`. Un vuelo sin aterrizajes, con `0` o con `1,5` no se guarda. Con `2`, la ficha de la lista lo muestra, el CSV y el JSON lo incluyen y los totales lo suman. Un vuelo anterior sin el dato se muestra con `—`, se restaura e importa en blanco y no suma |
| CA-39 | En Ajustes, "Borrar todos los registros" no borra nada hasta escribir `BORRAR`; "Cancelar" lo deja todo igual. Tras confirmar, la lista queda vacía, los totales a 0, el catálogo de aviones y el campo base siguen ahí, y restaurar una copia JSON hecha antes recupera los registros idénticos |
| CA-40 | En Vuelos, con un vuelo `travesía`, otro `local` y otro sin tipo, elegir «Travesía» deja solo el primero, «Sin tipo» solo el tercero, «Instrucción» muestra «Ningún registro coincide con el filtro» y «Todos» devuelve los tres. El filtro no afecta a Totales ni a Gráficos |
| CA-41 | Con registros de `EC-ABC` (1 y 14 de marzo) y `EC-XYZ` (31 de marzo), exportar el CSV con Desde `14/03` y Hasta `31/03` incluye los dos registros de esas fechas (extremos inclusivos); añadir avión `EC-ABC` deja solo el del 14. Con Desde posterior a Hasta aparece un error y no se descarga nada. La copia JSON sigue llevando los tres registros |

## 10. Fuera de alcance de la versión 1

Confirmado por el diseño:

- Cuentas, nube o sincronización entre dispositivos.
- Horas en UTC y vuelos que cruzan la medianoche.
- Comprobar la coherencia entre vuelos consecutivos (por ejemplo, que el cuentahoras de inicio coincida con el fin del vuelo anterior).
- Otros idiomas distintos del español y otras unidades distintas de litros.
- Filtros por rango de fechas (el filtro por avión es global; el de tipo de vuelo existe solo en la lista, sección 6.1).
- Totales o gráficos agrupados por tipo de vuelo o por aeródromo.
- Importar desde formatos distintos del CSV de la sección 7.1, o desde otras aplicaciones.
- Imprimir o exportar a PDF.

Las cuatro funciones que se barajaron para dejarlas fuera (filtro por avión, gráficos, notas en vuelos e importar CSV) **entran en la versión 1** por decisión del usuario.

## 11. Decisiones confirmadas y supuestos

Confirmadas por el usuario:

1. El aviso A1 salta con una diferencia de **6 minutos o más** entre el cuentahoras y el tiempo de bloque.
2. Los litros admiten **1 decimal**.
3. No se permiten fechas **futuras**.
4. Entran en la versión 1: filtro por avión, gráficos, notas en los vuelos e importación de CSV.
5. El filtro por avión es **global** (una sola selección para lista, totales y gráficos).
6. Hay cuatro gráficos: horas por mes, consumo por mes, consumo por registro y horas por avión.
7. Las notas de un vuelo son: observaciones, aeródromo de salida, aeródromo de llegada y tipo de vuelo.
8. La importación de CSV detecta duplicados **por contenido** (tipo, fecha, matrícula, hora de inicio y hora de fin).

Asumidas sin preguntar (a revisar):

- Los cuatro campos nuevos de un vuelo son **opcionales**.
- Los tipos de vuelo son `local`, `travesía`, `instrucción` y `otro`.
- Aeródromos hasta 40 caracteres y observaciones hasta 500.
- La observación de un mantenimiento usa el mismo campo `observaciones` que la de un vuelo (antes se llamaba `nota`).
- El filtro no se guarda entre sesiones, y el gráfico de horas por avión lo ignora.
- Los gráficos de mes muestran un año completo con selector de año, y el de consumo por registro muestra los últimos 30.
- Las horas por mes se pueden ver como bloque, vuelo o cuentahoras.
- La importación de CSV es "todo o nada": una sola fila con error cancela la importación.
- La importación acepta fechas `dd/mm/aaaa`, horas `H:mm` y decimales con punto, para tolerar CSV reguardados desde Excel.
- A1 compara el cuentahoras con el **tiempo de bloque** (no con el de vuelo).
- Los mantenimientos llevan avión, matrícula y fecha, igual que los vuelos.
- La pantalla Totales muestra los vuelos y los mantenimientos por separado en el recuento, aunque sus horas se suman juntas.
- Los registros se ordenan por fecha y, dentro del mismo día, por hora de inicio.
- Aterrizajes: obligatorio al guardar un vuelo, con `1` propuesto. Los vuelos anteriores se dejan en blanco (decisión del usuario, que aportará los datos). Se suman en Totales y van en CSV (columna tras `cuentahoras_fin`) y JSON. El esquema pasa a la v2 sin cambiar índices.
