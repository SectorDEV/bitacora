// Horas "HH:mm" <-> minutos enteros, y duraciones "h:mm".

/** Convierte "HH:mm" o "H:mm" a minutos desde las 00:00. Devuelve null si no es válida. */
export function horaAMinutos(texto: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(texto.trim());
  if (!m) return null;
  const horas = Number(m[1]);
  const minutos = Number(m[2]);
  if (horas > 23 || minutos > 59) return null;
  return horas * 60 + minutos;
}

/** Da formato `h:mm` a una duración en minutos (los minutos siempre con dos cifras). */
export function formatearDuracion(minutos: number): string {
  const signo = minutos < 0 ? "-" : "";
  const abs = Math.abs(Math.round(minutos));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${signo}${h}:${String(m).padStart(2, "0")}`;
}
