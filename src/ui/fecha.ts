// Fecha local del móvil como "AAAA-MM-DD" (no UTC: un vuelo de tarde-noche
// no debe caer en el día siguiente). El dominio la recibe como parámetro.
export function hoyLocal(): string {
  const d = new Date();
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}
