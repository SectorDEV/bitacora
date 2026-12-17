// Cuentahoras en décimas enteras: 1234,5 h -> 12345. Evita errores de coma flotante.

/** Convierte un número guardado (1234.5) a décimas enteras. */
export function aDecimas(valor: number): number {
  return Math.round(valor * 10);
}

/**
 * Lee lo que escribe el usuario, con `,` o `.`, y devuelve décimas enteras.
 * Devuelve null si no es un número con como mucho 1 decimal.
 */
export function parsearCuentahoras(texto: string): number | null {
  const m = /^(\d+)(?:[.,](\d))?$/.exec(texto.trim());
  if (!m) return null;
  return Number(m[1]) * 10 + Number(m[2] ?? 0);
}

/** Décimas -> texto con coma y 1 decimal (12345 -> "1234,5"). */
export function formatearCuentahoras(decimas: number): string {
  const signo = decimas < 0 ? "-" : "";
  const abs = Math.abs(Math.round(decimas));
  return `${signo}${Math.floor(abs / 10)},${abs % 10}`;
}

/** Décimas -> minutos exactos (0,1 h = 6 min). */
export function decimasAMinutos(decimas: number): number {
  return decimas * 6;
}
