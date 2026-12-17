import { afterEach, describe, expect, it, vi } from "vitest";
import { nuevoId } from "../../src/ui/id";

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("nuevoId", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("genera un UUID v4 válido", () => {
    expect(nuevoId()).toMatch(UUID_V4);
  });

  it("funciona sin crypto.randomUUID (contexto no seguro, p. ej. http en el móvil)", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: globalThis.crypto.getRandomValues.bind(
        globalThis.crypto,
      ),
    });
    const a = nuevoId();
    const b = nuevoId();
    expect(a).toMatch(UUID_V4);
    expect(a).not.toBe(b);
  });
});
