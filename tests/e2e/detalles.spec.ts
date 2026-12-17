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

test("CA-23: detalles del vuelo (tipo, aeródromos y observaciones)", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  await rellenarBasico(page);

  // El bloque va plegado por defecto
  const detalles = page.locator("details.detalles");
  await expect(detalles).not.toHaveAttribute("open", "");
  await expect(page.getByLabel("Aeródromo de salida")).toBeHidden();
  await detalles.getByText("Detalles (opcional)").click();
  await expect(page.getByLabel("Aeródromo de salida")).toBeVisible();

  // Un aeródromo de 41 caracteres no se guarda
  await page.getByLabel("Aeródromo de salida").fill("X".repeat(41));
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  await expect(page.getByText("Máximo 40 caracteres.")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Nuevo vuelo" }),
  ).toBeVisible(); // sigue en el formulario

  // Travesía, LECU → LEVS y observaciones
  await page.getByLabel("Tipo de vuelo").selectOption("travesía");
  await page.getByLabel("Aeródromo de salida").fill("LECU");
  await page.getByLabel("Aeródromo de llegada").fill("LEVS");
  await page.getByLabel("Observaciones").fill("Vuelo de prueba");
  await page.getByRole("button", { name: "Guardar vuelo" }).click();

  // La lista muestra la ruta y el tipo de vuelo
  const fila = page.locator(".fila");
  await expect(fila).toHaveCount(1);
  await expect(fila.locator("[data-test=detalle]")).toHaveText(
    "LECU → LEVS · travesía",
  );

  // Al reabrirlo, los detalles siguen ahí y el bloque se abre solo
  await fila.click();
  await expect(
    page.getByRole("heading", { name: "Editar vuelo" }),
  ).toBeVisible();
  await expect(detalles).toHaveAttribute("open", "");
  await expect(page.getByLabel("Tipo de vuelo")).toHaveValue("travesía");
  await expect(page.getByLabel("Aeródromo de salida")).toHaveValue("LECU");
  await expect(page.getByLabel("Aeródromo de llegada")).toHaveValue("LEVS");
  await expect(page.getByLabel("Observaciones")).toHaveValue("Vuelo de prueba");

  // Se pueden cambiar y se guardan
  await page.getByLabel("Aeródromo de llegada").fill("LEMD");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.locator(".fila [data-test=detalle]")).toHaveText(
    "LECU → LEMD · travesía",
  );
});

test("un vuelo sin detalles también se guarda, y un mantenimiento solo tiene observaciones", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Registrar el primer vuelo" }).click();
  await rellenarBasico(page);
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  await expect(page.locator(".fila")).toHaveCount(1);
  // Sin campo base ni cambios, el vuelo nuevo es "local" y no tiene ruta
  await expect(page.locator(".fila [data-test=detalle]")).toHaveText("local");

  await page.getByRole("button", { name: "Nuevo vuelo" }).click();
  await page
    .getByRole("button", { name: "Mantenimiento", exact: true })
    .click();
  await page
    .locator("details.detalles")
    .getByText("Detalles (opcional)")
    .click();
  await expect(page.getByLabel("Observaciones")).toBeVisible();
  await expect(page.getByLabel("Tipo de vuelo")).toHaveCount(0);
  await expect(page.getByLabel("Aeródromo de salida")).toHaveCount(0);
});
