import { expect, test } from "@playwright/test";

const base = {
  tipo: "vuelo",
  avion: "Cessna 172",
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
};
// Copia "a mano": horas sin cero inicial, matrícula en minúsculas y con espacios.
const copiaSucia = {
  app: "bitacora",
  version: 1,
  exportadoEn: "2026-12-17T10:00:00Z",
  aviones: [
    { avion: "Cessna 172", matricula: "ec-abc" },
    { avion: "Piper PA-28", matricula: "EC-XYZ" },
  ],
  registros: [
    {
      ...base,
      id: "a",
      fecha: "2026-03-14",
      matricula: " ec-abc ",
      horaInicio: "9:00",
      horaDespegue: "9:10",
      horaAterrizaje: "10:20",
      horaFin: "10:30",
      cuentahorasInicio: 100,
      cuentahorasFin: 101.5,
      consumidoL: 24,
    },
    {
      ...base,
      id: "b",
      avion: "Piper PA-28",
      fecha: "2026-03-15",
      matricula: "EC-XYZ",
      horaInicio: "11:00",
      horaDespegue: "11:10",
      horaAterrizaje: "12:00",
      horaFin: "12:10",
      cuentahorasInicio: 50,
      cuentahorasFin: 51.2,
      consumidoL: 18,
    },
  ],
};

async function restaurar(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Ajustes" }).click();
  await page.locator('input[type="file"][accept*="json"]').setInputFiles({
    name: "copia.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(copiaSucia)),
  });
}

test("restaurar JSON en pantalla: normaliza y refresca el catálogo al momento", async ({
  page,
}) => {
  await page.goto("./");
  await restaurar(page);
  await expect(
    page.getByText("Copia restaurada: 2 añadidos, 0 omitidos."),
  ).toBeVisible();
  // El catálogo se actualiza sin cambiar de pestaña
  await expect(page.locator(".lista-catalogo li")).toHaveCount(2);
  await expect(page.locator(".lista-catalogo")).toContainText("EC-ABC");

  // La matrícula quedó normalizada: una sola opción por avión en el filtro
  await page.getByRole("button", { name: "Vuelos" }).click();
  await expect(page.locator(".filtro option")).toHaveText([
    "Todos",
    "EC-ABC",
    "EC-XYZ",
  ]);
});

test("CA-24: el filtro por avión se comparte entre Vuelos, Totales y Gráficos", async ({
  page,
}) => {
  await page.goto("./");
  await restaurar(page);
  await page.getByRole("button", { name: "Vuelos" }).click();
  await page.locator(".filtro select").selectOption("EC-XYZ");
  await expect(page.locator(".fila")).toHaveCount(1);

  await page.getByRole("button", { name: "Totales" }).click();
  await expect(page.locator(".filtro select")).toHaveValue("EC-XYZ");
  await page.getByRole("button", { name: "Gráficos" }).click();
  await expect(page.locator(".filtro select")).toHaveValue("EC-XYZ");
});

test("CA-10 y CA-29: totales y gráficos funcionan sin conexión", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await restaurar(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Totales" }).click();
  await expect(page.getByRole("heading", { name: "Totales" })).toBeVisible();
  await page.getByRole("button", { name: "Gráficos" }).click();
  await expect(page.locator("svg.grafico").first()).toBeVisible();
  await context.setOffline(false);
});

test("CA-29: sin registros los gráficos dicen que no hay datos", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Gráficos" }).click();
  await expect(page.getByText("Sin datos para mostrar").first()).toBeVisible();
});

test("CA-22: sin scroll horizontal a 360 px en ninguna pantalla", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("./");
  await restaurar(page);
  for (const nombre of ["Vuelos", "Totales", "Gráficos", "Ajustes"]) {
    await page.getByRole("button", { name: nombre }).click();
    const desborda = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(desborda, nombre).toBe(false);
  }
  await page.getByRole("button", { name: "Vuelos" }).click();
  await page.getByRole("button", { name: "Nuevo vuelo" }).click();
  const desborda = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(desborda, "formulario").toBe(false);
});

test("CA-39: borrar todos los vuelos pide escribir BORRAR y conserva el catálogo", async ({
  page,
}) => {
  await page.goto("./");
  await restaurar(page);
  await expect(page.getByText("Copia restaurada: 2 añadidos, 0 omitidos.")).toBeVisible();

  await page.getByRole("button", { name: "Borrar todos los registros" }).click();
  const borrar = page.getByRole("button", { name: "Borrar todo" });
  await expect(borrar).toBeDisabled();
  await page.getByLabel(/Escribe BORRAR/).fill("borra");
  await expect(borrar).toBeDisabled();

  // Cancelar no borra nada
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: "Vuelos" }).click();
  await expect(page.locator(".fila")).toHaveCount(2);

  // Confirmar sí
  await page.getByRole("button", { name: "Ajustes" }).click();
  await page.getByRole("button", { name: "Borrar todos los registros" }).click();
  await page.getByLabel(/Escribe BORRAR/).fill("borrar");
  await expect(borrar).toBeEnabled();
  await borrar.click();
  await expect(page.getByText(/Se han borrado 2 registros/)).toBeVisible();
  await expect(page.locator(".lista-catalogo li")).toHaveCount(2);
  await page.getByRole("button", { name: "Vuelos" }).click();
  await expect(page.getByText("Aún no hay vuelos en tu bitácora.")).toBeVisible();
});
