import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Regla de dependencias de PLAN.md: `domain` es puro y no importa nada de
// `data`, de `ui`, ni de librerías de interfaz o del navegador.
const RAIZ_DOMINIO = join(__dirname, "..", "..", "src", "domain");

function archivosTs(carpeta: string): string[] {
  if (!existsSync(carpeta)) return [];
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) return archivosTs(ruta);
    return /\.tsx?$/.test(nombre) ? [ruta] : [];
  });
}

describe("arquitectura", () => {
  it("la carpeta src/domain existe", () => {
    expect(existsSync(RAIZ_DOMINIO)).toBe(true);
  });

  it("src/domain no importa de data, ui ni de preact", () => {
    const prohibidos = [/from\s+["'][^"']*\/(data|ui)\//, /from\s+["']preact/];
    const infracciones = archivosTs(RAIZ_DOMINIO).filter((ruta) => {
      const contenido = readFileSync(ruta, "utf8");
      return prohibidos.some((patron) => patron.test(contenido));
    });
    expect(infracciones).toEqual([]);
  });
});
