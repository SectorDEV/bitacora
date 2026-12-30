import { describe, expect, it } from "vitest";
import {
  calculoVivo,
  construirRegistro,
  formularioDesdeRegistro,
  fechaValida,
  formularioNuevo,
  formularioVacio,
  validarFormulario,
  type FormularioRegistro,
} from "../../src/domain/formulario";
import { avisoA1 } from "../../src/domain/validacion";
import type { Vuelo } from "../../src/domain/tipos";

const HOY = "2026-12-17";
// Ejemplo 1 del SPEC, tal como se escribe en el formulario
const ej1: FormularioRegistro = {
  tipo: "vuelo",
  tipoVuelo: "",
  aerodromoSalida: "",
  aerodromoLlegada: "",
  observaciones: "",
  fecha: "2026-03-14",
  avion: "Cessna 172",
  matricula: "ec-abc ",
  horaInicio: "10:00",
  cuentahorasInicio: "1234,5",
  horaDespegue: "10:12",
  horaAterrizaje: "11:27",
  horaFin: "11:35",
  cuentahorasFin: "1235.9",
  aterrizajes: "1",
  repostadoL: "40,0",
  consumidoL: "28,0",
};
const con = (cambios: Partial<FormularioRegistro>): FormularioRegistro => ({ ...ej1, ...cambios });

describe("formulario vacío", () => {
  it("la fecha por defecto es hoy", () => {
    expect(formularioVacio(HOY).fecha).toBe(HOY);
  });
});

describe("CA-01 en vivo: ejemplo 1", () => {
  it("textos bajo el formulario", () => {
    expect(calculoVivo(ej1)).toEqual({
      bloque: "1:35",
      vuelo: "1:15",
      cuentahoras: "1,4 h (1:24)",
      consumo: "17,7 L/h",
    });
  });
  it("el ejemplo 1 es válido y muestra el aviso A1 (11 min)", () => {
    const r = validarFormulario(ej1, HOY);
    expect(r.errores).toEqual({});
    expect(r.avisos).toHaveLength(1);
    expect(r.avisos[0]).toContain("11 min");
  });
});

describe("cálculo en vivo con campos a medio escribir", () => {
  it("todo vacío: —", () => {
    expect(calculoVivo(formularioVacio(HOY))).toEqual({ bloque: "—", vuelo: "—", cuentahoras: "—", consumo: "—" });
  });
  it("solo con inicio y fin ya hay bloque", () => {
    const v = calculoVivo({ ...formularioVacio(HOY), horaInicio: "9:00", horaFin: "09:25" });
    expect(v.bloque).toBe("0:25");
    expect(v.consumo).toBe("—");
  });
  it("hora fin parcial o anterior al inicio: —", () => {
    expect(calculoVivo(con({ horaFin: "1" })).bloque).toBe("—");
    expect(calculoVivo(con({ horaFin: "09:00" })).bloque).toBe("—");
  });
  it("bloque 0: consumo —", () => {
    expect(calculoVivo(con({ horaFin: "10:00" })).consumo).toBe("—");
  });
  it("cuentahoras final menor que el inicial: —", () => {
    expect(calculoVivo(con({ cuentahorasFin: "1234,0" })).cuentahoras).toBe("—");
  });
});

describe("validación en vivo", () => {
  it("campo obligatorio vacío (E1/E8)", () => {
    const r = validarFormulario(formularioVacio(HOY), HOY);
    for (const campo of [
      "avion", "matricula", "horaInicio", "horaDespegue", "horaAterrizaje", "horaFin",
      "cuentahorasInicio", "cuentahorasFin",
    ] as const) {
      expect(r.errores[campo], campo).toBeTruthy();
    }
    expect(r.errores.fecha).toBeUndefined();
    expect(r.errores.repostadoL).toBeUndefined(); // opcional
    expect(r.errores.consumidoL).toBeUndefined(); // opcional
  });
  it("E2: hora no válida", () => {
    expect(validarFormulario(con({ horaFin: "25:00" }), HOY).errores.horaFin).toMatch(/no válida/);
  });
  it("CA-04: fin anterior al inicio (E3, y explica la medianoche)", () => {
    expect(validarFormulario(con({ horaFin: "09:30" }), HOY).errores.horas).toMatch(/medianoche/);
  });
  it("CA-05: aterrizaje igual al despegue", () => {
    expect(validarFormulario(con({ horaAterrizaje: "10:12" }), HOY).errores.horas).toBeTruthy();
  });
  it("CA-06: cuentahoras final menor (E5)", () => {
    expect(validarFormulario(con({ cuentahorasFin: "1234,0" }), HOY).errores.cuentahorasFin).toMatch(/menor/);
  });
  it("E6: más de un decimal o negativo", () => {
    expect(validarFormulario(con({ cuentahorasInicio: "1234,55" }), HOY).errores.cuentahorasInicio).toBeTruthy();
    expect(validarFormulario(con({ consumidoL: "-1" }), HOY).errores.consumidoL).toBeTruthy();
    expect(validarFormulario(con({ repostadoL: "40,25" }), HOY).errores.repostadoL).toBeTruthy();
  });
  it("E7: fecha futura o inexistente; hoy sí vale", () => {
    expect(validarFormulario(con({ fecha: "2026-12-18" }), HOY).errores.fecha).toMatch(/posterior/);
    expect(validarFormulario(con({ fecha: "2026-02-30" }), HOY).errores.fecha).toMatch(/no válida/);
    expect(validarFormulario(con({ fecha: HOY }), HOY).errores.fecha).toBeUndefined();
  });
  it("CA-08: sin repostado es válido; sin despegue no", () => {
    expect(validarFormulario(con({ repostadoL: "" }), HOY).errores).toEqual({});
    expect(validarFormulario(con({ horaDespegue: "" }), HOY).errores.horaDespegue).toBeTruthy();
  });
});

describe("fechaValida", () => {
  it.each([
    ["2026-03-14", true],
    ["2024-02-29", true],
    ["2026-02-29", false],
    ["2100-02-29", false],
    ["2000-02-29", true],
    ["2026-13-01", false],
    ["2026-04-31", false],
    ["14/03/2026", false],
  ])("%s -> %s", (texto, esperado) => {
    expect(fechaValida(texto)).toBe(esperado);
  });
});

describe("CA-07: aviso A1 (umbral de 6 minutos, incluido)", () => {
  it.each([
    [95, 14, true], // 1,4 h = 84 min, diferencia 11
    [95, 15, false], // 90 min, diferencia 5
    [95, 17, true], // 102 min, diferencia 7
    [90, 14, true], // 84 min, diferencia exacta de 6
    [25, 4, false], // ejemplo 2: 24 min, diferencia 1
  ])("bloque %i min, cuentahoras %i décimas -> aviso %s", (bloque, dec, avisa) => {
    expect(avisoA1(bloque, dec) !== null).toBe(avisa);
  });
  it("el mensaje indica ambos valores y la diferencia", () => {
    expect(avisoA1(95, 14)).toBe(
      "El cuentahoras marca 1,4 h (1:24) y el bloque 1:35: difieren en 11 min. Revisa las lecturas.",
    );
  });
  it("el ejemplo 2 no avisa en el formulario", () => {
    const m = con({ horaInicio: "09:00", horaDespegue: "09:05", horaAterrizaje: "09:20", horaFin: "09:25", cuentahorasInicio: "1235,9", cuentahorasFin: "1236,3" });
    expect(validarFormulario(m, HOY).avisos).toEqual([]);
  });
});

describe("construirRegistro", () => {
  it("normaliza matrícula, horas y números", () => {
    const v = construirRegistro(con({ horaInicio: "9:00" }), "id-1", "2026-03-14T12:00:00Z");
    expect(v).toMatchObject({
      id: "id-1",
      tipo: "vuelo",
      matricula: "EC-ABC",
      horaInicio: "09:00",
      cuentahorasInicio: 1234.5,
      cuentahorasFin: 1235.9,
      repostadoL: 40,
      consumidoL: 28,
      creadoEn: "2026-03-14T12:00:00Z",
    });
  });
  it("sin repostado no guarda el campo", () => {
    expect("repostadoL" in construirRegistro(con({ repostadoL: " " }), "x", "t")).toBe(false);
  });
  it("lanza error si se llama con datos inválidos", () => {
    expect(() => construirRegistro(con({ horaFin: "" }), "x", "t")).toThrow();
  });
});

describe("editar un vuelo guardado", () => {
  const guardado = construirRegistro(ej1, "id-1", "2026-03-14T12:00:00Z") as Vuelo;
  it("ida y vuelta: formulario -> vuelo -> formulario", () => {
    const f = formularioDesdeRegistro(guardado);
    expect(f).toMatchObject({
      matricula: "EC-ABC",
      cuentahorasInicio: "1234,5",
      cuentahorasFin: "1235,9",
      repostadoL: "40,0",
      consumidoL: "28,0",
    });
    expect(validarFormulario(f, HOY).errores).toEqual({});
    expect(construirRegistro(f, "id-1", "2026-03-14T12:00:00Z")).toEqual(guardado);
  });
  it("sin repostado el campo queda vacío", () => {
    const sin = { ...guardado };
    delete sin.repostadoL;
    expect(formularioDesdeRegistro(sin).repostadoL).toBe("");
  });
  it("al guardar los cambios, creadoEn no cambia y actualizadoEn sí", () => {
    const f = { ...formularioDesdeRegistro(guardado), consumidoL: "30,0" };
    const nuevo = construirRegistro(f, guardado.id, "2026-04-01T09:00:00Z", guardado.creadoEn);
    expect(nuevo).toMatchObject({
      id: "id-1",
      creadoEn: "2026-03-14T12:00:00Z",
      actualizadoEn: "2026-04-01T09:00:00Z",
      consumidoL: 30,
    });
  });
});

// Ejemplo 2 del SPEC, tal como se escribe en el formulario de mantenimiento
const ej2: FormularioRegistro = {
  ...formularioVacio(HOY, "mantenimiento"),
  fecha: "2026-03-20",
  avion: "Cessna 172",
  matricula: "EC-ABC",
  horaInicio: "09:00",
  cuentahorasInicio: "1235,9",
  horaFin: "09:25",
  cuentahorasFin: "1236,3",
  consumidoL: "6,0",
};

describe("CA-02 en vivo: ejemplo 2 (mantenimiento)", () => {
  it("textos bajo el formulario", () => {
    expect(calculoVivo(ej2)).toEqual({
      bloque: "0:25",
      vuelo: "—",
      cuentahoras: "0,4 h (0:24)",
      consumo: "14,4 L/h",
    });
  });
  it("es válido y no muestra el aviso A1 (1 min de diferencia)", () => {
    expect(validarFormulario(ej2, HOY)).toEqual({ errores: {}, avisos: [] });
  });
  it("ignora despegue, aterrizaje y repostado aunque tengan basura", () => {
    const r = validarFormulario({ ...ej2, horaDespegue: "zz", horaAterrizaje: "99:99", repostadoL: "abc" }, HOY);
    expect(r.errores).toEqual({});
    expect(calculoVivo({ ...ej2, horaDespegue: "10:00", horaAterrizaje: "11:00" }).vuelo).toBe("—");
  });
});

describe("CA-09: mantenimiento", () => {
  it("se guarda sin despegue, aterrizaje ni repostado", () => {
    const m = construirRegistro({ ...ej2, horaDespegue: "10:00", repostadoL: "40" }, "m1", "t");
    expect(m).toEqual({
      id: "m1",
      tipo: "mantenimiento",
      fecha: "2026-03-20",
      avion: "Cessna 172",
      matricula: "EC-ABC",
      horaInicio: "09:00",
      cuentahorasInicio: 1235.9,
      horaFin: "09:25",
      cuentahorasFin: 1236.3,
      consumidoL: 6,
      creadoEn: "t",
      actualizadoEn: "t",
    });
    expect("horaDespegue" in m).toBe(false);
    expect("repostadoL" in m).toBe(false);
  });
  it("admite observaciones (recortadas)", () => {
    const m = construirRegistro({ ...ej2, observaciones: "  Nivel de aceite OK  " }, "m1", "t");
    expect(m.observaciones).toBe("Nivel de aceite OK");
    expect(construirRegistro({ ...ej2, observaciones: "   " }, "m1", "t").observaciones).toBeUndefined();
  });
  it("E4: fin anterior o igual al inicio", () => {
    expect(validarFormulario({ ...ej2, horaFin: "08:59" }, HOY).errores.horas).toMatch(/medianoche/);
    expect(validarFormulario({ ...ej2, horaFin: "09:00" }, HOY).errores.horas).toBeTruthy();
  });
  it("E1: faltan la hora de inicio o de fin", () => {
    const r = validarFormulario({ ...ej2, horaInicio: "", horaFin: "" }, HOY);
    expect(r.errores.horaInicio).toBeTruthy();
    expect(r.errores.horaFin).toBeTruthy();
  });
  it("E9: observaciones de más de 500 caracteres", () => {
    expect(validarFormulario({ ...ej2, observaciones: "a".repeat(500) }, HOY).errores).toEqual({});
    expect(validarFormulario({ ...ej2, observaciones: "a".repeat(501) }, HOY).errores.observaciones).toBeTruthy();
  });
  it("ida y vuelta: formulario -> mantenimiento -> formulario", () => {
    const m = construirRegistro({ ...ej2, observaciones: "Revisión" }, "m1", "t");
    const f = formularioDesdeRegistro(m);
    expect(f).toMatchObject({ tipo: "mantenimiento", cuentahorasInicio: "1235,9", consumidoL: "6,0", observaciones: "Revisión" });
    expect(construirRegistro(f, "m1", "t")).toEqual(m);
  });
  it("cambiar un vuelo a mantenimiento descarta despegue y repostado", () => {
    const v = construirRegistro(ej1, "x", "t");
    const m = construirRegistro({ ...formularioDesdeRegistro(v), tipo: "mantenimiento" }, "x", "t");
    expect(m.tipo).toBe("mantenimiento");
    expect("horaDespegue" in m).toBe(false);
    expect("repostadoL" in m).toBe(false);
  });
});

describe("CA-23: bloque Detalles de un vuelo", () => {
  const detalles = con({ tipoVuelo: "travesía", aerodromoSalida: " LECU ", aerodromoLlegada: "LEVS", observaciones: "Vuelo de prueba" });
  it("un vuelo con travesía, LECU, LEVS y observaciones se guarda y se vuelve a abrir igual", () => {
    expect(validarFormulario(detalles, HOY).errores).toEqual({});
    const v = construirRegistro(detalles, "id", "t") as Vuelo;
    expect(v).toMatchObject({ tipoVuelo: "travesía", aerodromoSalida: "LECU", aerodromoLlegada: "LEVS", observaciones: "Vuelo de prueba" });
    expect(formularioDesdeRegistro(v)).toMatchObject({
      tipoVuelo: "travesía",
      aerodromoSalida: "LECU",
      aerodromoLlegada: "LEVS",
      observaciones: "Vuelo de prueba",
    });
  });
  it("un vuelo sin detalles también se guarda y no lleva esos campos", () => {
    const v = construirRegistro(ej1, "id", "t");
    expect(validarFormulario(ej1, HOY).errores).toEqual({});
    for (const campo of ["tipoVuelo", "aerodromoSalida", "aerodromoLlegada", "observaciones"]) expect(v).not.toHaveProperty(campo);
  });
  it("los textos vacíos o con solo espacios se guardan como sin valor", () => {
    const v = construirRegistro(con({ aerodromoSalida: "   ", aerodromoLlegada: "", observaciones: "  " }), "id", "t");
    for (const campo of ["aerodromoSalida", "aerodromoLlegada", "observaciones"]) expect(v).not.toHaveProperty(campo);
  });
  it("E9: un aeródromo de 41 caracteres no se guarda; de 40 sí", () => {
    expect(validarFormulario(con({ aerodromoSalida: "x".repeat(41) }), HOY).errores.aerodromoSalida).toBeTruthy();
    expect(validarFormulario(con({ aerodromoLlegada: "x".repeat(41) }), HOY).errores.aerodromoLlegada).toBeTruthy();
    expect(validarFormulario(con({ aerodromoSalida: "x".repeat(40), aerodromoLlegada: "x".repeat(40) }), HOY).errores).toEqual({});
  });
  it("E9: el tipo de vuelo debe ser uno de los permitidos", () => {
    for (const t of ["local", "travesía", "instrucción", "otro", ""]) {
      expect(validarFormulario(con({ tipoVuelo: t }), HOY).errores.tipoVuelo, t).toBeUndefined();
    }
    expect(validarFormulario(con({ tipoVuelo: "acrobacia" }), HOY).errores.tipoVuelo).toBeTruthy();
  });
  it("en un mantenimiento se ignoran el tipo de vuelo y los aeródromos", () => {
    const m = { ...ej2, tipoVuelo: "acrobacia", aerodromoSalida: "x".repeat(99) };
    expect(validarFormulario(m, HOY).errores).toEqual({});
    const r = construirRegistro(m, "id", "t");
    for (const campo of ["tipoVuelo", "aerodromoSalida", "aerodromoLlegada"]) expect(r).not.toHaveProperty(campo);
  });
});

describe("aterrizajes", () => {
  it("un vuelo nuevo propone 1 aterrizaje; el vacío no", () => {
    expect(formularioNuevo(HOY).aterrizajes).toBe("1");
    expect(formularioVacio(HOY).aterrizajes).toBe("");
  });
  it("es obligatorio en un vuelo", () => {
    expect(validarFormulario(con({ aterrizajes: "" }), HOY).errores.aterrizajes).toMatch(/Faltan/);
  });
  it.each(["0", "-1", "1,5", "1.5", "abc", "100"])("rechaza %s", (texto) => {
    expect(validarFormulario(con({ aterrizajes: texto }), HOY).errores.aterrizajes).toMatch(/entero/);
  });
  it.each(["1", "3", " 12 ", "99"])("acepta %s", (texto) => {
    expect(validarFormulario(con({ aterrizajes: texto }), HOY).errores.aterrizajes).toBeUndefined();
  });
  it("con aterrizajesOpcionales, vacío vale pero un valor malo sigue fallando", () => {
    const o = { aterrizajesOpcionales: true };
    expect(validarFormulario(con({ aterrizajes: "" }), HOY, o).errores.aterrizajes).toBeUndefined();
    expect(validarFormulario(con({ aterrizajes: "0" }), HOY, o).errores.aterrizajes).toBeDefined();
  });
  it("un mantenimiento no los pide", () => {
    expect(validarFormulario({ ...ej2, aterrizajes: "" }, HOY).errores.aterrizajes).toBeUndefined();
  });
  it("se guardan como número y vuelven al formulario como texto", () => {
    const r = construirRegistro(con({ aterrizajes: "2" }), "id", "2026-03-14T12:00:00Z");
    expect(r.tipo === "vuelo" && r.aterrizajes).toBe(2);
    expect(formularioDesdeRegistro(r).aterrizajes).toBe("2");
  });
  it("un vuelo antiguo sin dato queda en blanco al editarlo", () => {
    const r = construirRegistro(con({ aterrizajes: "" }), "id", "2026-03-14T12:00:00Z");
    expect(r.tipo === "vuelo" && "aterrizajes" in r).toBe(false);
    expect(formularioDesdeRegistro(r).aterrizajes).toBe("");
  });
});
