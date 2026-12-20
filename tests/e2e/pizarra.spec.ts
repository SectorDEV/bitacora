import { expect, test, type Page } from "@playwright/test";

async function rayar(page: Page) {
  const lienzo = page.locator("canvas.pizarra-lienzo");
  const caja = (await lienzo.boundingBox())!;
  await page.mouse.move(caja.x + 40, caja.y + 40);
  await page.mouse.down();
  await page.mouse.move(caja.x + 160, caja.y + 90, { steps: 5 });
  await page.mouse.up();
}

test("la pizarra conserva los trazos al ir y volver, se borra con confirmación y al guardar", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  await page.getByLabel("Cuentahoras de inicio").fill("100");
  await page.getByLabel("Hora de encendido").fill("10:00");

  await page.getByRole("button", { name: "Pizarra" }).click();
  const lienzo = page.locator("canvas.pizarra-lienzo");
  await expect(lienzo).toHaveAttribute("data-trazos", "0");
  expect((await lienzo.boundingBox())!.height).toBeGreaterThan(2000);
  await rayar(page);
  await expect(lienzo).toHaveAttribute("data-trazos", "1");

  // Vuelve al formulario con lo escrito intacto y reabre la pizarra con su contenido
  await page.getByRole("button", { name: "← Registro" }).click();
  await expect(page.getByLabel("Hora de encendido")).toHaveValue("10:00");
  await page.getByRole("button", { name: "Pizarra" }).click();
  await expect(lienzo).toHaveAttribute("data-trazos", "1");

  // Borrar pide confirmación
  await page.getByRole("button", { name: "Borrar", exact: true }).click();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(lienzo).toHaveAttribute("data-trazos", "1");
  await page.getByRole("button", { name: "Borrar", exact: true }).click();
  await page.getByRole("button", { name: "Sí, borrar" }).click();
  await expect(lienzo).toHaveAttribute("data-trazos", "0");

  // Atrás del móvil cierra la pizarra y no el formulario
  await rayar(page);
  await page.goBack();
  await expect(page.getByLabel("Hora de encendido")).toHaveValue("10:00");

  // Guardar el vuelo la deja en blanco para el siguiente
  await page.getByLabel("Modelo").fill("Cessna 172");
  await page.getByLabel("Matrícula").fill("EC-ABC");
  await page.getByLabel("Hora de despegue").fill("10:05");
  await page.getByLabel("Hora de aterrizaje").fill("10:55");
  await page.getByLabel("Hora de apagado").fill("11:00");
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  await page.getByRole("button", { name: "Nuevo" }).click();
  await page.getByRole("button", { name: "Pizarra" }).click();
  await expect(lienzo).toHaveAttribute("data-trazos", "0");
});
