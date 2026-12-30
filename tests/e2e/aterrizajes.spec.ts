import { expect, test } from "@playwright/test";

// CA-38: el campo Aterrizajes y la ficha completa de la lista.
test("CA-38: aterrizajes tras el cuentahoras de fin y ficha con todos los datos", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Nuevo vuelo" }).click();

  // Va justo después de "Cuentahoras de fin", propone 1 y usa teclado numérico.
  const etiquetas = await page
    .locator("label.campo .etiqueta")
    .allTextContents();
  expect(etiquetas.indexOf("Aterrizajes")).toBe(
    etiquetas.indexOf("Cuentahoras de fin") + 1,
  );
  const campo = page.getByLabel("Aterrizajes");
  await expect(campo).toHaveValue("1");
  await expect(campo).toHaveAttribute("inputmode", "numeric");

  await page.getByLabel("Fecha").fill("2026-03-14");
  await page.getByLabel("Modelo").fill("Cessna 172");
  await page.getByLabel("Matrícula").fill("ec-abc");
  await page.getByLabel("Hora de encendido").fill("10:00");
  await page.getByLabel("Cuentahoras de inicio").fill("1234,5");
  await page.getByLabel("Hora de despegue").fill("10:12");
  await page.getByLabel("Hora de aterrizaje").fill("11:27");
  await page.getByLabel("Hora de apagado", { exact: true }).fill("11:35");
  await page.getByLabel("Cuentahoras de fin").fill("1235,9");
  await page.getByLabel("Repostado").fill("40,0");
  await page.getByLabel("Consumido").fill("28,0");

  // Vacío o 0 no se guarda.
  await campo.fill("0");
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  await expect(page.getByText(/entero de 1 a 99/)).toBeVisible();
  await campo.fill("");
  await page.getByRole("button", { name: "Guardar vuelo" }).click();
  await expect(page.getByText("Faltan los aterrizajes.")).toBeVisible();

  await campo.fill("2");
  await page.getByRole("button", { name: "Guardar vuelo" }).click();

  const fila = page.locator(".fila");
  await expect(fila).toHaveCount(1);
  await expect(fila).toContainText("Cessna 172");
  await expect(fila).toContainText("🛫");
  await expect(fila).toContainText("10:12");
  await expect(fila).toContainText("🛬");
  await expect(fila).toContainText("11:27");
  await expect(fila.locator("[data-test=cuentahoras]")).toContainText(
    "1234,5 → 1235,9",
  );
  await expect(fila.locator("[data-test=aterrizajes]")).toContainText("2");
  await expect(fila.locator("[data-test=combustible]")).toContainText(
    "Repostado 40,0 L",
  );
  await expect(fila.locator("[data-test=combustible]")).toContainText(
    "Consumido 28,0 L",
  );

  // Sin scroll horizontal con 360 px
  await page.setViewportSize({ width: 360, height: 800 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "test-results/ficha-vuelo.png" });

  // Totales
  await page.getByRole("button", { name: "Totales" }).click();
  await page.getByRole("button", { name: "Total", exact: true }).click();
  await expect(page.locator("[data-test=aterrizajes]")).toHaveText("2");
});
