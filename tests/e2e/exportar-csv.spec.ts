import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const base = { tipo: "vuelo", creadoEn: "2026-03-14T12:00:00Z", actualizadoEn: "2026-03-14T12:00:00Z" };
const vuelo = (id: string, fecha: string, matricula: string, avion: string) => ({
  ...base, id, fecha, matricula, avion,
  horaInicio: "10:00", horaDespegue: "10:12", horaAterrizaje: "11:27", horaFin: "11:35",
  cuentahorasInicio: 100, cuentahorasFin: 101.4, consumidoL: 20,
});
const copia = {
  app: "bitacora", version: 1, exportadoEn: "2026-12-17T10:00:00Z",
  aviones: [{ avion: "Cessna 172", matricula: "EC-ABC" }, { avion: "Piper PA-28", matricula: "EC-XYZ" }],
  registros: [
    vuelo("a", "2026-03-01", "EC-ABC", "Cessna 172"),
    vuelo("b", "2026-03-14", "EC-ABC", "Cessna 172"),
    vuelo("c", "2026-03-31", "EC-XYZ", "Piper PA-28"),
  ],
};

async function exportar(page: Page, boton: string): Promise<string> {
  const descarga = page.waitForEvent("download");
  await page.getByRole("button", { name: boton }).click();
  return readFileSync(await (await descarga).path(), "utf-8");
}

// CA-41: el CSV se limita por fechas y avión; la copia JSON no.
test("CA-41: exportar CSV entre fechas y por avión", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Ajustes" }).click();
  await page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: "copia.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(copia)),
  });
  await expect(page.getByText("Copia restaurada: 3 añadidos")).toBeVisible();

  const filas = (csv: string) => csv.trim().split("\r\n").length - 1;

  await page.getByLabel("Desde").fill("2026-03-14");
  await page.getByLabel("Hasta").fill("2026-03-31");
  expect(filas(await exportar(page, "Exportar CSV (para Excel)"))).toBe(2);

  await page.getByLabel("Avión del CSV").selectOption("EC-ABC");
  const csv = await exportar(page, "Exportar CSV (para Excel)");
  expect(filas(csv)).toBe(1);
  expect(csv).toContain("2026-03-14");

  // Rango al revés: error y nada que descargar
  await page.getByLabel("Desde").fill("2026-04-01");
  await expect(page.getByText(/no puede ser posterior/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Exportar CSV (para Excel)" })).toBeDisabled();

  // La copia JSON lleva todo
  const json = JSON.parse(await exportar(page, "Crear copia JSON"));
  expect(json.registros).toHaveLength(3);
});
