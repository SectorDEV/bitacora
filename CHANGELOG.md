# Cambios

## 0.1.0 (2026-12-18)

Primera versión publicada, en https://sectordev.github.io/bitacora/. No había versión anterior, así que se recoge todo lo que ya hace la app:

- Registro de vuelos con horas de encendido, despegue, aterrizaje y apagado, cuentahoras y combustible, con el cálculo en vivo del tiempo de bloque, el tiempo de vuelo, las horas del cuentahoras y el consumo en L/h.
- Registro de mantenimientos, que suman en bloque, cuentahoras y combustible.
- Al escribir una hora, se copia a las siguientes si siguen igual; el cuentahoras final se propone a partir del inicial y el bloque, y se puede cambiar.
- El campo Consumido es opcional; sin él, el consumo se muestra como «—» y no baja el consumo medio.
- Avisos y validaciones del formulario: horas en orden, números con un decimal, límites razonables y aviso si el cuentahoras y el bloque no cuadran.
- Lista de vuelos de más reciente a más antiguo, con el consumo horario, la ruta y el tipo de vuelo; tocar una fila abre la edición y se puede borrar con confirmación.
- Detalles opcionales del vuelo: tipo de vuelo, aeródromos de salida y llegada, y observaciones.
- Campo base en Ajustes: los vuelos nuevos salen como «local» con ese aeródromo de salida y llegada.
- Totales por mes, año o todo, con flechas para cambiar de mes.
- Filtro por avión compartido entre Vuelos, Totales y Gráficos.
- Gráficos de horas por mes, consumo medio por mes, consumo de los últimos 30 registros y horas por avión.
- Catálogo de aviones editable (añadir, renombrar y borrar) sin tocar los registros ya guardados.
- Exportar a CSV para Excel y copia de seguridad en JSON, que incluye el campo base.
- Importar un CSV y restaurar una copia JSON sin duplicar registros ni pisar datos existentes.
- La app funciona sin conexión, se puede instalar en el móvil y avisa cuando hay una versión nueva.
- Al instalarla se pide almacenamiento persistente, para que el navegador no borre los datos si falta espacio.
- El botón Atrás del móvil vuelve a la lista y, si hay datos sin guardar, pide confirmación antes de descartarlos.
- Interfaz pensada para el móvil: botones y campos de al menos 44 px y sin scroll horizontal desde 360 px.
