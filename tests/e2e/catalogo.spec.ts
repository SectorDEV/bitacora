import { expect, test, type Page } from "@playwright/test";

const ir = (page: Page, pestana: string) =>
  page.getByRole("navigation").getByRole("button", { name: pestana }).click();

async function anadirAvion(page: Page, modelo: string, matricula: string) {
  await page.getByLabel("Modelo del avión").fill(modelo);
  await page.getByLabel("Matrícula del avión").fill(matricula);
  await page.getByRole("button", { name: "Añadir avión" }).click();
}

test("catálogo de aviones: añadir, usar, renombrar y borrar sin tocar los registros (CA-17)", async ({
  page,
}) => {
  await page.goto("./");
  await ir(page, "Ajustes");
  await expect(page.getByText("Aún no hay aviones.")).toBeVisible();

  // Añadir (la matrícula se guarda en mayúsculas) y no se admiten duplicados
  await anadirAvion(page, "Cessna 172", "ec-abc");
  await expect(page.locator("[data-matricula=EC-ABC]")).toBeVisible();
  await anadirAvion(page, "Piper PA-28", "EC-XYZ");
  await expect(page.locator("[data-matricula=EC-ABC]")).toContainText(
    "Cessna 172",
  );
  await expect(page.locator("[data-matricula=EC-XYZ]")).toContainText(
    "Piper PA-28",
  );
  await anadirAvion(page, "Otro", " ec-abc ");
  await expect(
    page.getByText("Ya hay un avión con esa matrícula."),
  ).toBeVisible();
  await expect(page.locator(".lista-catalogo li")).toHaveCount(2);
  await anadirAvion(page, "", "");
  await expect(page.getByText("Falta el modelo.")).toBeVisible();

  // El avión del catálogo se elige al registrar un vuelo
  await ir(page, "Vuelos");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  await page.locator("form select").first().selectOption("EC-ABC");
  await page.getByLabel("Fecha").fill("2026-03-14");
  await page.getByLabel("Hora de encendido").fill("10:00");
  await page.getByLabel("Cuentahoras de inicio").fill("1234,5");
  await page.getByLabel("Hora de despegue").fill("10:12");
  await page.getByLabel("Hora de aterrizaje").fill("11:27");
  await page.getByLabel("Hora de apagado", { exact: true }).fill("11:35");
  await page.getByLabel("Cuentahoras de fin").fill("1235,9");
  await page.getByLabel("Consumido").fill("28,0");
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  await expect(page.locator(".fila")).toContainText("EC-ABC");

  // Renombrar EC-XYZ (modelo y matrícula)
  await ir(page, "Ajustes");
  await page.getByRole("button", { name: "Renombrar EC-XYZ" }).click();
  await page
    .locator("[data-matricula=EC-XYZ]")
    .getByLabel("Modelo")
    .fill("Piper Archer");
  await page
    .locator("[data-matricula=EC-XYZ]")
    .getByLabel("Matrícula")
    .fill("ec-new");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator("[data-matricula=EC-NEW]")).toContainText(
    "Piper Archer",
  );
  await expect(page.locator("[data-matricula=EC-XYZ]")).toHaveCount(0);

  // Renombrar no puede coger la matrícula de otra entrada
  await page.getByRole("button", { name: "Renombrar EC-NEW" }).click();
  await page
    .locator("[data-matricula=EC-NEW]")
    .getByLabel("Matrícula")
    .fill("EC-ABC");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(
    page.getByText("Ya hay un avión con esa matrícula."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();

  // Borrar pide confirmación e informa de los registros que NO cambian
  await page.getByRole("button", { name: "Borrar EC-ABC" }).click();
  await expect(
    page.getByText("Sus 1 registros no se modifican."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.locator("[data-matricula=EC-ABC]")).toBeVisible();
  await page.getByRole("button", { name: "Borrar EC-ABC" }).click();
  await page.getByRole("button", { name: "Sí, quitar" }).click();
  await expect(page.locator("[data-matricula=EC-ABC]")).toHaveCount(0);

  // El registro sigue ahí con su matrícula original
  await ir(page, "Vuelos");
  await expect(page.locator(".fila")).toHaveCount(1);
  await expect(page.locator(".fila")).toContainText("EC-ABC");
  await expect(page.locator(".fila")).toContainText("1:35");

  // Sin scroll horizontal en Ajustes
  await ir(page, "Ajustes");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
