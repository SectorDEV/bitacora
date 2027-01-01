import { expect, test, type Page } from "@playwright/test";

async function guardarVuelo(page: Page, matricula: string, tipo: string) {
  await page.getByRole("button", { name: "Nuevo vuelo" }).click();
  await page.getByLabel("Fecha").fill("2026-03-14");
  // Con aviones ya guardados el formulario ofrece el catálogo: se elige "Otro avión…".
  await page.getByLabel("Avión").selectOption({ label: "Otro avión…" });
  await page.getByLabel("Modelo").fill("Cessna 172");
  await page.getByLabel("Matrícula").fill(matricula);
  await page.getByLabel("Hora de encendido").fill("10:00");
  await page.getByLabel("Cuentahoras de inicio").fill("1234,5");
  await page.getByLabel("Hora de despegue").fill("10:12");
  await page.getByLabel("Hora de aterrizaje").fill("11:27");
  await page.getByLabel("Hora de apagado", { exact: true }).fill("11:35");
  await page.getByLabel("Cuentahoras de fin").fill("1235,9");
  await page.getByLabel("Consumido").fill("28,0");
  // El formulario propone "local": se fuerza el tipo pedido, también el vacío.
  await page.locator("details.detalles").getByText("Detalles (opcional)").click();
  await page.getByLabel("Tipo de vuelo").selectOption(tipo);
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
}

// CA-40: filtro por tipo de vuelo en la lista.
test("CA-40: filtrar la lista por tipo de vuelo", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  await page.getByLabel("Fecha").fill("2026-03-14");
  await page.getByLabel("Modelo").fill("Cessna 172");
  await page.getByLabel("Matrícula").fill("EC-AAA");
  await page.getByLabel("Hora de encendido").fill("10:00");
  await page.getByLabel("Cuentahoras de inicio").fill("1234,5");
  await page.getByLabel("Hora de despegue").fill("10:12");
  await page.getByLabel("Hora de aterrizaje").fill("11:27");
  await page.getByLabel("Hora de apagado", { exact: true }).fill("11:35");
  await page.getByLabel("Cuentahoras de fin").fill("1235,9");
  await page.getByLabel("Consumido").fill("28,0");
  await page.locator("details.detalles").getByText("Detalles (opcional)").click();
  await page.getByLabel("Tipo de vuelo").selectOption("travesía");
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  await guardarVuelo(page, "EC-BBB", "local");
  await guardarVuelo(page, "EC-CCC", "");

  const filas = page.locator(".fila");
  const filtro = page.getByLabel("Tipo de vuelo");
  await expect(filas).toHaveCount(3);

  await filtro.selectOption("travesía");
  await expect(filas).toHaveCount(1);
  await expect(filas).toContainText("EC-AAA");

  await filtro.selectOption("sin-tipo");
  await expect(filas).toHaveCount(1);
  await expect(filas).toContainText("EC-CCC");

  await filtro.selectOption("instrucción");
  await expect(filas).toHaveCount(0);
  await expect(page.getByText("Ningún registro coincide con el filtro.")).toBeVisible();

  await filtro.selectOption("");
  await expect(filas).toHaveCount(3);
});
