import { beforeEach, describe, expect, it } from "vitest";
import { anadirTrazo, borrarPizarra, trazosPizarra } from "../../src/ui/pizarra";

describe("pizarra (en memoria)", () => {
  beforeEach(() => borrarPizarra());

  it("empieza en blanco", () => {
    expect(trazosPizarra()).toEqual([]);
  });

  it("conserva los trazos añadidos, en orden", () => {
    anadirTrazo([{ x: 0.1, y: 10 }, { x: 0.2, y: 20 }]);
    anadirTrazo([{ x: 0.5, y: 500 }]);
    expect(trazosPizarra()).toHaveLength(2);
    expect(trazosPizarra()[1]).toEqual([{ x: 0.5, y: 500 }]);
  });

  it("ignora un trazo vacío", () => {
    anadirTrazo([]);
    expect(trazosPizarra()).toEqual([]);
  });

  it("borrar la deja en blanco", () => {
    anadirTrazo([{ x: 0.1, y: 10 }]);
    borrarPizarra();
    expect(trazosPizarra()).toEqual([]);
  });
});
