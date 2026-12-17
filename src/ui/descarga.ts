// Descarga un texto como archivo, sin enviarlo a ningún sitio: se crea en el propio
// dispositivo (Blob) y el navegador lo guarda. Es la única salida de datos de la app.
export function descargar(
  nombre: string,
  contenido: string,
  tipo: string,
): void {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}
