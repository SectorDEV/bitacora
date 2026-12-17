import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { BitacoraDB } from "../../src/data/db";
import {
  guardarRegistro,
  leerTodo,
  listarAviones,
  restaurarCopia,
} from "../../src/data/repositorio";
import {
  VERSION_COPIA,
  crearCopia,
  fusionar,
  migrarCopia,
  validarCopia,
  type CopiaJson,
} from "../../src/domain/copia";
import type { Mantenimiento, Registro, Vuelo } from "../../src/domain/tipos";

const HOY = "2026-12-17";
const comun = {
  avion: "Cessna 172",
  matricula: "EC-ABC",
  creadoEn: "2026-03-14T12:00:00Z",
  actualizadoEn: "2026-03-14T12:00:00Z",
};
// Ejemplo 1 (con todos los campos opcionales) y ejemplo 2 del SPEC
const ej1: Vuelo = {
  ...comun,
  id: "id-1",
  tipo: "vuelo",
  fecha: "2026-03-14",
  horaInicio: "10:00",
  horaDespegue: "10:12",
  horaAterrizaje: "11:27",
  horaFin: "11:35",
  cuentahorasInicio: 1234.5,
  cuentahorasFin: 1235.9,
  repostadoL: 40,
  consumidoL: 28,
  tipoVuelo: "travesía",
  aerodromoSalida: "LECU",
  aerodromoLlegada: "LEVS",
  observaciones: "Vuelo de prueba",
};
const ej2: Mantenimiento = {
  ...comun,
  id: "id-2",
  tipo: "mantenimiento",
  fecha: "2026-03-20",
  horaInicio: "09:00",
  horaFin: "09:25",
  cuentahorasInicio: 1235.9,
  cuentahorasFin: 1236.3,
  consumidoL: 6,
  observaciones: "Aceite y filtros",
};
const otro: Vuelo = {
  ...comun,
  id: "id-3",
  tipo: "vuelo",
  fecha: "2026-04-01",
  avion: "Piper PA-28",
  matricula: "EC-XYZ",
  horaInicio: "08:00",
  horaDespegue: "08:05",
  horaAterrizaje: "09:05",
  horaFin: "09:10",
  cuentahorasInicio: 500,
  cuentahorasFin: 501.2,
  consumidoL: 12,
};
const catalogo = [
  { avion: "Cessna 172", matricula: "EC-ABC" },
  { avion: "Piper PA-28", matricula: "EC-XYZ" },
];

/** Lo que pasa por un archivo: se escribe como texto y se vuelve a leer. */
const porArchivo = (copia: CopiaJson): unknown =>
  JSON.parse(JSON.stringify(copia, null, 2));
const copiaValida = (registros: Registro[] = [ej1, ej2, otro]) =>
  crearCopia(registros, catalogo, "2026-12-17T10:00:00Z");

describe("crearCopia", () => {
  it("lleva la app, la versión del esquema, la fecha, los aviones y los registros", () => {
    const c = copiaValida();
    expect(c).toMatchObject({
      app: "bitacora",
      version: VERSION_COPIA,
      exportadoEn: "2026-12-17T10:00:00Z",
    });
    expect(c.aviones).toEqual(catalogo);
    expect(c.registros).toHaveLength(3);
  });
  it("la versión de la copia es la 1, igual que el esquema de la base", async () => {
    expect(VERSION_COPIA).toBe(1);
    const db = new BitacoraDB("test-version");
    await db.open();
    expect(db.verno).toBe(VERSION_COPIA);
    db.close();
  });
});

describe("validarCopia: copia correcta", () => {
  it("acepta la copia y devuelve los mismos registros (ida y vuelta por texto)", () => {
    const r = validarCopia(porArchivo(copiaValida()), HOY);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.copia.registros).toEqual([ej1, ej2, otro]);
      expect(r.copia.aviones).toEqual(catalogo);
    }
  });
  it("un vuelo sin campos opcionales también es válido (CA-23)", () => {
    expect(validarCopia(porArchivo(copiaValida([otro])), HOY).ok).toBe(true);
  });
  it("una copia vacía es válida", () => {
    const r = validarCopia(porArchivo(crearCopia([], [], "x")), HOY);
    expect(r.ok && r.copia.registros).toEqual([]);
  });
  it("ignora los campos desconocidos", () => {
    const d = porArchivo(copiaValida([ej2])) as {
      registros: Record<string, unknown>[];
    };
    d.registros[0]!.campoRaro = "x";
    const r = validarCopia(d, HOY);
    expect(r.ok && "campoRaro" in r.copia.registros[0]!).toBe(false);
  });
});

describe("CA-21: archivos no válidos (todo o nada)", () => {
  const errores = (datos: unknown) => {
    const r = validarCopia(datos, HOY);
    return r.ok ? [] : r.errores;
  };
  it("no es una copia de Bitácora", () => {
    expect(errores({ hola: 1 })[0]).toMatch(/no es una copia/);
    expect(errores([1, 2])[0]).toMatch(/no es una copia/);
    expect(errores(null)[0]).toMatch(/no es una copia/);
    expect(errores({ app: "otra", version: 1 })[0]).toMatch(/no es una copia/);
  });
  it("versión inválida o más nueva que la de la app", () => {
    expect(
      errores({ app: "bitacora", version: "1", aviones: [], registros: [] })[0],
    ).toMatch(/versión válida/);
    expect(
      errores({ app: "bitacora", version: 0, aviones: [], registros: [] })[0],
    ).toMatch(/versión válida/);
    expect(
      errores({ app: "bitacora", version: 99, aviones: [], registros: [] })[0],
    ).toMatch(/más nueva/);
  });
  it("faltan las listas", () => {
    expect(errores({ app: "bitacora", version: 1 })[0]).toMatch(/listas/);
  });
  it("un registro con error invalida toda la copia y se indica cuál", () => {
    const d = porArchivo(copiaValida()) as {
      registros: Record<string, unknown>[];
    };
    d.registros[1]!.horaFin = "08:00"; // mantenimiento que acaba antes de empezar
    const e = errores(d);
    expect(e).toHaveLength(1);
    expect(e[0]).toContain("Registro 2 (id-2)");
    expect(e[0]).toMatch(/horas/);
  });
  it("valida cada vuelo con las reglas E1 a E9", () => {
    const d = (cambios: Record<string, unknown>) => {
      const c = porArchivo(copiaValida([ej1])) as {
        registros: Record<string, unknown>[];
      };
      Object.assign(c.registros[0]!, cambios);
      return errores(c).join(" | ");
    };
    expect(d({ horaAterrizaje: "10:00" })).toMatch(/horas/); // E3
    expect(d({ horaDespegue: "9:5x" })).toMatch(/horaDespegue/); // E2
    expect(d({ cuentahorasFin: 1230 })).toMatch(/cuentahorasFin/); // E5
    expect(d({ consumidoL: -1 })).toMatch(/consumidoL/); // E6 negativo
    expect(d({ consumidoL: 28.25 })).toMatch(/consumidoL/); // E6 más de 1 decimal
    expect(d({ repostadoL: 40.55 })).toMatch(/repostadoL/); // E6
    expect(d({ fecha: "2026-12-18" })).toMatch(/fecha/); // E7 futura
    expect(d({ fecha: "2026-02-30" })).toMatch(/fecha/); // E7 inexistente
    expect(d({ matricula: "  " })).toMatch(/matricula/); // E8
    expect(d({ avion: "" })).toMatch(/avion/); // E8
    expect(d({ aerodromoSalida: "x".repeat(41) })).toMatch(/aerodromoSalida/); // E9
    expect(d({ observaciones: "x".repeat(501) })).toMatch(/observaciones/); // E9
    expect(d({ tipoVuelo: "acrobacia" })).toMatch(/tipoVuelo/); // E9
  });
  it("campos que faltan o con el tipo equivocado", () => {
    const d = (cambios: Record<string, unknown>) => {
      const c = porArchivo(copiaValida([ej2])) as {
        registros: Record<string, unknown>[];
      };
      Object.assign(c.registros[0]!, cambios);
      return errores(c).join(" | ");
    };
    expect(d({ id: undefined })).toMatch(/id: falta/);
    expect(d({ id: "" })).toMatch(/id: está vacío/);
    expect(d({ tipo: "otro" })).toMatch(/tipo/);
    expect(d({ cuentahorasInicio: "1235,9" })).toMatch(
      /cuentahorasInicio: debe ser un número/,
    );
    expect(d({ horaInicio: 900 })).toMatch(/horaInicio: debe ser texto/);
  });
  it("un registro que no es un objeto", () => {
    const c = {
      app: "bitacora",
      version: 1,
      aviones: [],
      registros: ["texto", 5],
    };
    expect(errores(c)).toHaveLength(2);
  });
  it("lista todos los errores de todos los registros", () => {
    const d = porArchivo(copiaValida()) as {
      registros: Record<string, unknown>[];
    };
    d.registros[0]!.consumidoL = -1;
    d.registros[2]!.fecha = "2099-01-01";
    expect(errores(d)).toHaveLength(2);
  });
  it("aviones mal formados", () => {
    const c = {
      app: "bitacora",
      version: 1,
      aviones: [{ avion: "Cessna" }],
      registros: [],
    };
    expect(errores(c)[0]).toMatch(/Avión 1/);
  });
});

describe("migrarCopia", () => {
  it("acepta la versión 1", () => {
    expect(migrarCopia({ app: "bitacora", version: 1 }).ok).toBe(true);
  });
});

describe("fusionar (puro)", () => {
  it("añade los nuevos y omite los que ya existen, también los repetidos dentro del archivo", () => {
    const copia = copiaValida([ej1, ej2, otro, { ...ej1 }]);
    const r = fusionar(copia, new Set(["id-2"]), new Set(["EC-ABC"]));
    expect(r.nuevos.map((x) => x.id)).toEqual(["id-1", "id-3"]);
    expect(r.omitidos).toBe(2);
    expect(r.avionesNuevos).toEqual([
      { avion: "Piper PA-28", matricula: "EC-XYZ" },
    ]);
  });
});

let n = 0;
let db: BitacoraDB;
beforeEach(() => {
  db = new BitacoraDB(`copia-${n++}`);
});

async function cargarOriginales() {
  for (const r of [ej1, ej2, otro]) await guardarRegistro(db, r);
}
const ordenados = (rs: Registro[]) =>
  [...rs].sort((a, b) => a.id.localeCompare(b.id));

describe("CA-19: exportar, borrar todo y restaurar deja los registros idénticos", () => {
  it("ida y vuelta por la base y por un archivo de texto", async () => {
    await cargarOriginales();
    const antes = await leerTodo(db);
    const texto = JSON.stringify(
      crearCopia(antes.registros, antes.aviones, "2026-12-17T10:00:00Z"),
    );

    await db.registros.clear();
    await db.aviones.clear();
    expect(await db.registros.count()).toBe(0);

    const validada = validarCopia(JSON.parse(texto), HOY);
    expect(validada.ok).toBe(true);
    if (!validada.ok) return;
    const resumen = await restaurarCopia(db, validada.copia);

    expect(resumen).toEqual({ anadidos: 3, omitidos: 0, avionesNuevos: 2, campoBaseAdoptado: false });
    const despues = await leerTodo(db);
    expect(ordenados(despues.registros)).toEqual(ordenados(antes.registros)); // mismos datos, mismos id y marcas de tiempo
    expect(despues.aviones.map((a) => a.matricula).sort()).toEqual([
      "EC-ABC",
      "EC-XYZ",
    ]);
  });
});

describe("CA-20: restaurar dos veces el mismo archivo", () => {
  it("la segunda vez informa de 0 añadidos y no duplica", async () => {
    await cargarOriginales();
    const { registros, aviones } = await leerTodo(db);
    const v = validarCopia(
      porArchivo(crearCopia(registros, aviones, "x")),
      HOY,
    );
    if (!v.ok) throw new Error("copia no válida");
    await db.registros.clear();
    await db.aviones.clear();

    expect(await restaurarCopia(db, v.copia)).toEqual({
      anadidos: 3,
      omitidos: 0,
      avionesNuevos: 2, campoBaseAdoptado: false,
    });
    expect(await restaurarCopia(db, v.copia)).toEqual({
      anadidos: 0,
      omitidos: 3,
      avionesNuevos: 0, campoBaseAdoptado: false,
    });
    expect(await db.registros.count()).toBe(3);
    expect(await db.aviones.count()).toBe(2);
  });
  it("sobre una base que ya tiene los datos: todo omitido y nada modificado", async () => {
    await cargarOriginales();
    const modificado: Vuelo = { ...ej1, consumidoL: 99 };
    await db.registros.put(modificado);
    const v = validarCopia(porArchivo(copiaValida()), HOY);
    if (!v.ok) throw new Error("copia no válida");
    const r = await restaurarCopia(db, v.copia);
    expect(r).toEqual({ anadidos: 0, omitidos: 3, avionesNuevos: 0, campoBaseAdoptado: false });
    expect((await db.registros.get("id-1"))?.consumidoL).toBe(99); // el existente no se toca
  });
  it("fusiona: añade solo lo nuevo y conserva lo que había", async () => {
    await guardarRegistro(db, ej1);
    const v = validarCopia(porArchivo(copiaValida()), HOY);
    if (!v.ok) throw new Error("copia no válida");
    expect(await restaurarCopia(db, v.copia)).toEqual({
      anadidos: 2,
      omitidos: 1,
      avionesNuevos: 1, campoBaseAdoptado: false,
    });
    expect(await db.registros.count()).toBe(3);
  });
});

describe("CA-21: un archivo no válido no cambia ningún dato", () => {
  it("la validación falla antes de tocar la base", async () => {
    await guardarRegistro(db, ej1);
    const d = porArchivo(copiaValida()) as {
      registros: Record<string, unknown>[];
    };
    d.registros[2]!.consumidoL = -5; // el último registro es inválido
    expect(validarCopia(d, HOY).ok).toBe(false);
    expect(await db.registros.count()).toBe(1); // ni siquiera los válidos entran
    expect(await listarAviones(db)).toHaveLength(1);
  });
});

describe("CA-36: las exportaciones llevan todos los registros", () => {
  it("leerTodo no depende de ningún filtro", async () => {
    await cargarOriginales();
    const { registros } = await leerTodo(db);
    expect(new Set(registros.map((r) => r.matricula))).toEqual(
      new Set(["EC-ABC", "EC-XYZ"]),
    );
    expect(registros).toHaveLength(3);
  });
});
