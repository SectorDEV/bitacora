import { expect, test, type Page } from "@playwright/test";

// Ejemplo 1 del SPEC: bloque 1:35, vuelo 1:15, cuentahoras 1,4 h (1:24), consumo 17,7 L/h.
async function rellenarEjemplo1(page: Page) {
  await page.getByLabel("Fecha").fill("2026-03-14");
  await page.getByLabel("Modelo").fill("Cessna 172");
  await page.getByLabel("Matrícula").fill("ec-abc");
  await page.getByLabel("Hora de encendido").fill("10:00");
  await page.getByLabel("Cuentahoras de inicio").fill("1234,5");
  await page.getByLabel("Hora de despegue").fill("10:12");
  await page.getByLabel("Hora de aterrizaje").fill("11:27");
  await page.getByLabel("Hora de apagado", { exact: true }).fill("11:35");
  await page.getByLabel("Cuentahoras de fin").fill("1235.9"); // el punto también vale
  await page.getByLabel("Repostado").fill("40,0");
  await page.getByLabel("Consumido").fill("28,0");
}

/** Espera a que el service worker esté activo y controlando la página (hace falta una recarga). */
async function esperarControlDelServiceWorker(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect
    .poll(() =>
      page.evaluate(() => navigator.serviceWorker.controller !== null),
    )
    .toBe(true);
}

test("registrar un vuelo en un móvil de 390x844, verlo en la lista y en los totales", async ({
  page,
}) => {
  await page.goto("./");

  // 1. Estado vacío amable y botón "+" flotante
  await expect(
    page.getByText("Aún no hay vuelos en tu bitácora."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Nuevo vuelo" }).click();
  await expect(
    page.getByRole("heading", { name: "Nuevo vuelo" }),
  ).toBeVisible();

  // 2. La fecha de hoy viene por defecto y los campos usan el teclado adecuado
  await expect(page.getByLabel("Fecha")).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByLabel("Hora de encendido")).toHaveAttribute(
    "type",
    "time",
  );
  for (const campo of [
    "Cuentahoras de inicio",
    "Cuentahoras de fin",
    "Repostado",
    "Consumido",
  ]) {
    await expect(page.getByLabel(campo)).toHaveAttribute(
      "inputmode",
      "decimal",
    );
  }

  // 3. Cálculo en vivo (CA-01) y aviso A1
  await rellenarEjemplo1(page);
  await expect(page.locator("[data-test=bloque]")).toHaveText("1:35");
  await expect(page.locator("[data-test=vuelo]")).toHaveText("1:15");
  await expect(page.locator("[data-test=cuentahoras]")).toHaveText(
    "1,4 h (1:24)",
  );
  await expect(page.locator("[data-test=consumo]")).toHaveText("17,7 L/h");
  await expect(page.getByText(/difieren en 11 min/)).toBeVisible();

  // 4. Guardar vuelve a la lista con el vuelo
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  const fila = page.locator(".fila");
  await expect(fila).toHaveCount(1);
  await expect(fila).toContainText("14/03/2026");
  await expect(fila).toContainText("EC-ABC"); // la matrícula se guarda en mayúsculas
  await expect(fila).toContainText("1:15");
  await expect(fila).toContainText("1:35");
  await expect(fila).toContainText("17,7 L/h");

  // 5. Totales de marzo de 2026: se retrocede desde el mes actual
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Totales" })
    .click();
  const periodo = page.locator("[data-test=periodo]");
  for (
    let i = 0;
    i < 24 && !/marzo de 2026/i.test((await periodo.textContent()) ?? "");
    i++
  ) {
    await page.getByRole("button", { name: "Anterior" }).click();
  }
  await expect(periodo).toHaveText(/marzo de 2026/i);
  await expect(page.locator("[data-test=vuelos]")).toHaveText("1");
  await expect(page.locator("[data-test=vuelo]")).toHaveText("1:15");
  await expect(page.locator("[data-test=bloque]")).toHaveText("1:35");
  await expect(page.locator("[data-test=cuentahoras]")).toHaveText(
    "1,4 h (1:24)",
  );
  await expect(page.locator("[data-test=repostado]")).toHaveText("40,0 L");
  await expect(page.locator("[data-test=consumido]")).toHaveText("28,0 L");
  await expect(page.locator("[data-test=consumoMedio]")).toHaveText("17,7 L/h");

  // 6. Sin scroll horizontal
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  // 7. Persiste al recargar
  await page.reload();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Vuelos" })
    .click();
  await expect(page.locator(".fila")).toContainText("14/03/2026");
});

test("la app funciona sin conexión: abrir, leer y registrar (CA-10)", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await expect(
    page.getByText("Bitácora ya funciona sin conexión."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Entendido" }).click();

  // Se guarda un vuelo con conexión
  await page.getByRole("button", { name: "Nuevo vuelo" }).click();
  await rellenarEjemplo1(page);
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  await expect(page.locator(".fila")).toHaveCount(1);

  // Modo avión: se recarga y todo sigue ahí
  await esperarControlDelServiceWorker(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Vuelos" })).toBeVisible();
  await expect(page.locator(".fila")).toContainText("14/03/2026");

  // Sin conexión también se crea un mantenimiento (ejemplo 2) y se ve en la lista
  await page.getByRole("button", { name: "Nuevo vuelo" }).click();
  await page
    .getByRole("button", { name: "Mantenimiento", exact: true })
    .click();
  await page.getByLabel("Fecha").fill("2026-03-20");
  await page.getByLabel("Hora de encendido").fill("09:00");
  await page.getByLabel("Cuentahoras de inicio").fill("1235,9");
  await page.getByLabel("Hora de apagado", { exact: true }).fill("09:25");
  await page.getByLabel("Cuentahoras de fin").fill("1236,3");
  await page.getByLabel("Consumido").fill("6,0");
  await expect(page.locator("[data-test=bloque]")).toHaveText("0:25");
  await expect(page.locator("[data-test=vuelo]")).toHaveText("—");
  await expect(page.locator("[data-test=cuentahoras]")).toHaveText(
    "0,4 h (0:24)",
  );
  await expect(page.locator("[data-test=consumo]")).toHaveText("14,4 L/h");
  await page.getByRole("button", { name: "Guardar mantenimiento" }).click();
  await expect(page.locator(".fila")).toHaveCount(2);
  await expect(page.locator(".fila").first()).toContainText("Mantenimiento");

  // Y las demás pantallas se abren sin red
  for (const pestana of ["Totales", "Gráficos", "Ajustes"]) {
    await page
      .getByRole("navigation")
      .getByRole("button", { name: pestana })
      .click();
    await expect(page.getByRole("heading", { name: pestana })).toBeVisible();
  }
});
