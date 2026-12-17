import { expect, test, type Page } from "@playwright/test";

async function rellenarBasico(page: Page) {
  await page.getByLabel("Fecha").fill("2026-03-14");
  await page.getByLabel("Modelo").fill("Cessna 172");
  await page.getByLabel("Matrícula").fill("EC-ABC");
  await page.getByLabel("Hora de encendido").fill("10:00");
  await page.getByLabel("Cuentahoras de inicio").fill("1234,5");
  await page.getByLabel("Hora de despegue").fill("10:12");
  await page.getByLabel("Hora de aterrizaje").fill("11:27");
  await page.getByLabel("Hora de apagado", { exact: true }).fill("11:35");
  await page.getByLabel("Cuentahoras de fin").fill("1235,9");
  await page.getByLabel("Consumido").fill("28,0");
}

test("Atrás del móvil vuelve a la lista sin salir de la app", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  await expect(
    page.getByRole("heading", { name: "Nuevo vuelo" }),
  ).toBeVisible();

  await page.goBack();
  await expect(page.getByRole("heading", { name: "Vuelos" })).toBeVisible();
  expect(page.url()).toContain("/");
});

test("Atrás y Volver con datos escritos piden confirmación y no pierden nada", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  await page.getByLabel("Modelo").fill("Cessna 172");

  // Atrás del móvil: se queda en el formulario y pregunta
  await page.goBack();
  await expect(
    page.getByRole("alertdialog", { name: "Confirmar salida" }),
  ).toBeVisible();
  await expect(page.getByLabel("Modelo")).toHaveValue("Cessna 172");

  // Seguir editando conserva lo escrito
  await page.getByRole("button", { name: "Seguir editando" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByLabel("Modelo")).toHaveValue("Cessna 172");

  // "← Volver" también pregunta; salir sin guardar descarta y vuelve a la lista
  await page.getByRole("button", { name: "← Volver" }).click();
  await expect(
    page.getByRole("alertdialog", { name: "Confirmar salida" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Salir sin guardar" }).click();
  await expect(page.getByRole("heading", { name: "Vuelos" })).toBeVisible();
});

test("Guardar no deja entradas de más en el historial", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  await rellenarBasico(page);
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  await expect(page.locator(".fila")).toHaveCount(1);

  // La fila muestra el consumo horario (17,7 L/h), no los litros
  await expect(page.locator(".fila")).toContainText("17,7 L/h");

  // Atrás ya no vuelve al formulario
  await page.goBack().catch(() => undefined);
  await expect(page.getByRole("heading", { name: /Nuevo vuelo/ })).toHaveCount(
    0,
  );
});

test("CA-16: borrar pide confirmación y la lista se queda vacía", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  await rellenarBasico(page);
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  await page.locator(".fila").click();

  await page.getByRole("button", { name: "Borrar vuelo" }).click();
  await expect(
    page.getByRole("alertdialog", { name: "Confirmar borrado" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: "← Volver" }).click();
  await expect(page.locator(".fila")).toHaveCount(1); // cancelar no borra

  await page.locator(".fila").click();
  await page.getByRole("button", { name: "Borrar vuelo" }).click();
  await page.getByRole("button", { name: "Sí, borrar" }).click();
  await expect(
    page.getByText("Aún no hay vuelos en tu bitácora."),
  ).toBeVisible();
});

test("objetivos táctiles de al menos 44 px en el formulario", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  const pequenos = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        "button, input, select, summary",
      ),
    ]
      .filter((e) => e.offsetParent !== null)
      .map((e) => ({
        t: e.textContent?.trim() || e.getAttribute("aria-label") || e.tagName,
        h: e.getBoundingClientRect().height,
      }))
      .filter((e) => e.h < 44),
  );
  expect(pequenos).toEqual([]);
});
