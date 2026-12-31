// Borrado de todos los registros desde Ajustes: es irreversible, así que el botón rojo
// solo se habilita cuando el usuario escribe la palabra de confirmación.

export const PALABRA_BORRADO = "BORRAR";

/** ¿Lo escrito confirma el borrado? Ignora mayúsculas y espacios en los extremos. */
export function confirmaBorradoTotal(texto: string): boolean {
  return texto.trim().toUpperCase() === PALABRA_BORRADO;
}
