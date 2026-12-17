import { expect, test } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

test("el manifiesto describe una PWA instalable llamada Bitácora", async ({
  request,
}) => {
  const respuesta = await request.get("manifest.webmanifest");
  expect(respuesta.ok()).toBe(true);
  const m = await respuesta.json();

  expect(m.name).toBe("Bitácora");
  expect(m.short_name).toBe("Bitácora");
  expect(m.lang).toBe("es");
  expect(m.display).toBe("standalone");
  expect(m.start_url).toBe("/bitacora/");
  expect(m.scope).toBe("/bitacora/");
  expect(m.id).toBe("/bitacora/");
  expect(m.theme_color).toBe("#1d4ed8");
  expect(m.background_color).toBeTruthy();

  const iconos: { src: string; sizes: string; purpose?: string }[] = m.icons;
  expect(iconos.some((i) => i.sizes === "192x192")).toBe(true);
  expect(
    iconos.some((i) => i.sizes === "512x512" && (i.purpose ?? "any") === "any"),
  ).toBe(true);
  expect(iconos.some((i) => i.purpose === "maskable")).toBe(true);

  // Todos los iconos declarados existen
  for (const icono of iconos) {
    const r = await request.get(icono.src.replace(/^\//, ""));
    expect(r.ok(), icono.src).toBe(true);
  }
});

test("la página enlaza el manifiesto, el color de tema y los iconos", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    /manifest\.webmanifest/,
  );
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    "content",
    "#1d4ed8",
  );
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    "href",
    "/bitacora/apple-touch-icon.png",
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

test("el service worker se registra y guarda la app para usarla sin conexión", async ({
  page,
}) => {
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready);

  // `ready` llega con el worker aún "activating": se espera a que termine de activarse.
  await expect
    .poll(() =>
      page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state),
    )
    .toBe("activated");
  const alcance = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(alcance).toMatch(/\/bitacora\/$/);

  // La caché de precarga contiene el HTML, el código y los iconos
  const urlsGuardadas = () =>
    page.evaluate(async () => {
      const urls: string[] = [];
      for (const n of await caches.keys())
        for (const r of await (await caches.open(n)).keys())
          urls.push(new URL(r.url).pathname);
      return urls;
    });
  await expect.poll(urlsGuardadas).toContain("/bitacora/index.html");
  const guardados = await urlsGuardadas();
  expect(guardados.some((u) => /\/assets\/index-.*\.js$/.test(u))).toBe(true);
  expect(guardados.some((u) => /\/assets\/index-.*\.css$/.test(u))).toBe(true);
  expect(guardados).toContain("/bitacora/icon-192.png");
  expect(guardados).toContain("/bitacora/icon-maskable-512.png");
});

test("no se usan recursos externos: solo se pide al propio origen", async ({
  page,
}) => {
  const externas: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (
      !["localhost", ""].includes(url.hostname) &&
      !r.url().startsWith("data:") &&
      !r.url().startsWith("blob:")
    )
      externas.push(r.url());
  });
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.getByRole("heading", { name: "Vuelos" })).toBeVisible();
  expect(externas).toEqual([]);
});

test("avisa cuando hay una versión nueva y se actualiza al aceptar", async ({ page }) => {
  const ruta = join(process.cwd(), "dist", "sw.js");
  const original = readFileSync(ruta, "utf8");
  try {
    await page.goto("./");
    await expect(page.getByText("Bitácora ya funciona sin conexión.")).toBeVisible();
    await page.getByRole("button", { name: "Entendido" }).click();
    await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state)).toBe("activated");

    // Como en el uso real, la página ya está controlada por el service worker (tras recargar);
    // si no, el nuevo se activaría al instante en vez de quedar esperando.
    await page.reload();
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

    // Se "publica" una versión nueva: un service worker distinto byte a byte
    writeFileSync(ruta, original + `\n// versión nueva ${Date.now()}\n`);
    await page.evaluate(async () => {
      const registro = await navigator.serviceWorker.ready;
      await registro.update();
    });

    const aviso = page.getByRole("status").filter({ hasText: "Hay una versión nueva de Bitácora." });
    await expect(aviso).toBeVisible();

    // "Más tarde" lo oculta sin actualizar
    await aviso.getByRole("button", { name: "Más tarde" }).click();
    await expect(aviso).toBeHidden();
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting !== null)).toBe(true);

    // Al volver a comprobar reaparece; "Actualizar" activa la versión nueva
    await page.reload();
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
    await expect(aviso).toBeVisible();
    await aviso.getByRole("button", { name: "Actualizar" }).click();
    // La página se recarga con el worker nuevo: se espera a que no quede ninguno en espera.
    await expect
      .poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting ?? null).catch(() => "recargando"))
      .toBeNull();
    await expect(page.getByRole("heading", { name: "Vuelos" })).toBeVisible();
    await expect(aviso).toBeHidden();
  } finally {
    writeFileSync(ruta, original); // deja dist como estaba
  }
});
