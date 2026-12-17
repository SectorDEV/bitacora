import { expect, test } from "@playwright/test";

test("las horas se copian a las siguientes y el cuentahoras final se calcula", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();

  await page.getByLabel("Cuentahoras de inicio").fill("1234,5");
  await page.getByLabel("Hora de encendido").fill("10:00");
  await expect(page.getByLabel("Hora de despegue")).toHaveValue("10:00");
  await expect(page.getByLabel("Hora de aterrizaje")).toHaveValue("10:00");
  await expect(page.getByLabel("Hora de apagado")).toHaveValue("10:00");
  await expect(page.getByLabel("Cuentahoras de fin")).toHaveValue("1234,5");

  await page.getByLabel("Hora de despegue").fill("10:12");
  await expect(page.getByLabel("Hora de aterrizaje")).toHaveValue("10:12");
  await expect(page.getByLabel("Hora de apagado")).toHaveValue("10:12");

  await page.getByLabel("Hora de aterrizaje").fill("11:27");
  await expect(page.getByLabel("Hora de apagado")).toHaveValue("11:27");

  await page.getByLabel("Hora de apagado").fill("11:35");
  // bloque 1:35 = 95 min = 15,83 décimas -> 16: 1234,5 + 1,6
  await expect(page.getByLabel("Cuentahoras de fin")).toHaveValue("1236,1");

  // Si el usuario lo cambia, ya no se recalcula
  await page.getByLabel("Cuentahoras de fin").fill("1235,9");
  await page.getByLabel("Hora de apagado").fill("11:40");
  await expect(page.getByLabel("Cuentahoras de fin")).toHaveValue("1235,9");
});

test("Consumido puede quedar vacío y el vuelo se guarda con consumo —", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  await page.getByLabel("Modelo").fill("Cessna 172");
  await page.getByLabel("Matrícula").fill("EC-ABC");
  await page.getByLabel("Cuentahoras de inicio").fill("100");
  await page.getByLabel("Hora de encendido").fill("10:00");
  await page.getByLabel("Hora de despegue").fill("10:05");
  await page.getByLabel("Hora de aterrizaje").fill("10:55");
  await page.getByLabel("Hora de apagado").fill("11:00");
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  await expect(page.locator(".fila")).toHaveCount(1);
  await expect(page.locator(".fila")).toContainText("Consumo —");
});

test("campo base: se guarda en Ajustes y rellena salida y llegada con tipo local", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Ajustes" }).click();
  await page.getByLabel("Campo base").fill("lecu");
  await page.getByRole("button", { name: "Guardar campo base" }).click();
  await expect(page.getByLabel("Campo base")).toHaveValue("LECU");

  await page.getByRole("button", { name: "Vuelos" }).click();
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  // Los detalles siguen plegados, pero ya llevan los valores por defecto
  await expect(page.locator("details.detalles")).not.toHaveAttribute("open", "");
  await page.locator("details.detalles").getByText("Detalles (opcional)").click();
  await expect(page.getByLabel("Tipo de vuelo")).toHaveValue("local");
  await expect(page.getByLabel("Aeródromo de salida")).toHaveValue("LECU");
  await expect(page.getByLabel("Aeródromo de llegada")).toHaveValue("LECU");
});
