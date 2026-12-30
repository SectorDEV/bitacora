import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { BitacoraDB, Avion } from "../../data/db";
import {
  borrarRegistro,
  campoBase,
  guardarRegistro,
  listarAviones,
  ultimoAvion,
  ultimoRegistro,
} from "../../data/repositorio";
import {
  calculoVivo,
  cambiarHora,
  construirRegistro,
  cuentahorasATexto,
  cuentahorasFinSugerido,
  formularioDesdeRegistro,
  formularioNuevo,
  validarFormulario,
  type CampoFormulario,
  type FormularioRegistro,
} from "../../domain/formulario";
import { TIPOS_VUELO, type Registro } from "../../domain/tipos";
import { Campo } from "../componentes/Campo";
import { Pizarra } from "../componentes/Pizarra";
import { hoyLocal } from "../fecha";
import { nuevoId } from "../id";
import { borrarPizarra } from "../pizarra";

const NUEVO = "__nuevo__";

interface Props {
  db: BitacoraDB;
  /** Registro a editar; sin él, es uno nuevo. */
  registro?: Registro;
  /** Se llama al guardar, borrar o volver: la app vuelve a la lista. */
  alTerminar: () => void;
}

export function EditorRegistro({ db, registro: original, alTerminar }: Props) {
  const editando = original !== undefined;
  const hoy = hoyLocal();
  const [form, setFormCrudo] = useState<FormularioRegistro>(() =>
    original ? formularioDesdeRegistro(original) : formularioNuevo(hoy),
  );
  const [aviones, setAviones] = useState<Avion[]>([]);
  const [avionNuevo, setAvionNuevo] = useState(editando);
  const [tocados, setTocados] = useState<Set<CampoFormulario>>(new Set());
  const [intentado, setIntentado] = useState(false);
  const [inicioManual, setInicioManual] = useState(editando);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  const [fallo, setFallo] = useState("");
  const [confirmandoSalida, setConfirmandoSalida] = useState(false);

  // Atrás del móvil y "← Volver": si hay algo escrito sin guardar, se pregunta antes de descartarlo.
  // Al abrir el formulario se añade una entrada al historial, así Atrás vuelve a la lista en vez
  // de salir de la app.
  const hayCambios = tocados.size > 0;
  const hayCambiosRef = useRef(false);
  hayCambiosRef.current = hayCambios;
  const alTerminarRef = useRef(alTerminar);
  alTerminarRef.current = alTerminar;
  const escuchando = useRef(true);
  // La pizarra se abre encima del formulario, que sigue montado con todo lo escrito. Atrás la cierra.
  const [pizarraAbierta, setPizarraAbierta] = useState(false);
  const pizarraRef = useRef(false);
  pizarraRef.current = pizarraAbierta;
  const ignorarAtras = useRef(false);

  useEffect(() => {
    history.pushState({ bitacora: "editor" }, "");
    const alRetroceder = () => {
      if (ignorarAtras.current) {
        ignorarAtras.current = false;
        return;
      }
      if (pizarraRef.current) {
        setPizarraAbierta(false);
        return;
      }
      if (!escuchando.current) return;
      if (hayCambiosRef.current) {
        history.pushState({ bitacora: "editor" }, ""); // nos quedamos aquí y preguntamos
        setConfirmandoSalida(true);
      } else {
        escuchando.current = false;
        alTerminarRef.current();
      }
    };
    window.addEventListener("popstate", alRetroceder);
    return () => window.removeEventListener("popstate", alRetroceder);
  }, []);

  /** Sale del formulario por la interfaz (guardar, borrar, volver): deshace la entrada del historial. */
  function cerrar() {
    if (escuchando.current) {
      escuchando.current = false;
      if (history.state?.bitacora === "editor") history.back();
    }
    alTerminar();
  }
  function abrirPizarra() {
    history.pushState({ bitacora: "pizarra" }, "");
    setPizarraAbierta(true);
  }
  function cerrarPizarra() {
    if (history.state?.bitacora === "pizarra") {
      ignorarAtras.current = true;
      history.back();
    }
    setPizarraAbierta(false);
  }
  function pedirSalir() {
    if (hayCambios) setConfirmandoSalida(true);
    else cerrar();
  }
  // "Detalles (opcional)" va plegado por defecto; se abre solo si el registro ya tiene alguno.
  // Un vuelo nuevo ya lleva tipo "local" y el campo base, pero sigue plegado.
  const [detallesAbiertos, setDetallesAbiertos] = useState(
    () =>
      editando &&
      !!(
        form.tipoVuelo ||
        form.aerodromoSalida ||
        form.aerodromoLlegada ||
        form.observaciones
      ),
  );

  const { errores, avisos } = useMemo(
    () => validarFormulario(form, hoy),
    [form, hoy],
  );
  const vivo = useMemo(() => calculoVivo(form), [form]);

  /** Cuentahoras de inicio propuesto: el de fin del último registro (vuelo o mantenimiento) de esa matrícula. */
  async function propuestaInicio(matricula: string): Promise<string> {
    const ultimo = await ultimoRegistro(db, matricula);
    return ultimo ? cuentahorasATexto(ultimo.cuentahorasFin) : "";
  }

  useEffect(() => {
    (async () => {
      if (editando) {
        const lista = await listarAviones(db);
        setAviones(lista);
        // Si el avión del registro sigue en el catálogo se muestra elegido; si no, como texto.
        if (lista.some((a) => a.matricula === original.matricula))
          setAvionNuevo(false);
        return;
      }
      const lista = await listarAviones(db);
      setAviones(lista);
      // Campo base (Ajustes): salida y llegada por defecto, salvo que ya se hayan tocado.
      const base = await campoBase(db);
      if (base) {
        setForm((f) => ({
          ...f,
          aerodromoSalida: f.aerodromoSalida || base,
          aerodromoLlegada: f.aerodromoLlegada || base,
        }));
      }
      const ultimo = await ultimoAvion(db);
      if (ultimo) {
        const inicio = await propuestaInicio(ultimo.matricula);
        setForm((f) => ({
          ...f,
          avion: ultimo.avion,
          matricula: ultimo.matricula,
          cuentahorasInicio: inicio,
        }));
      } else if (lista.length === 0) {
        setAvionNuevo(true);
      }
    })();
  }, []);

  // El cuentahoras final se calcula solo (inicial + bloque) hasta que el usuario lo escribe.
  // Al editar un registro guardado ya viene escrito: no se recalcula. Se recalcula dentro de
  // cada cambio del formulario (no en un efecto aparte): así nunca llega tarde ni pisa lo
  // que el usuario acaba de escribir.
  const [, setFinManualEstado] = useState(editando);
  const finManualRef = useRef(editando);
  const setFinManual = (v: boolean) => {
    finManualRef.current = v;
    setFinManualEstado(v);
  };
  const setForm = (cambio: (f: FormularioRegistro) => FormularioRegistro) =>
    setFormCrudo((anterior) => {
      const f = cambio(anterior);
      if (finManualRef.current) return f;
      const sugerido = cuentahorasFinSugerido(f);
      return sugerido !== null && sugerido !== f.cuentahorasFin ? { ...f, cuentahorasFin: sugerido } : f;
    });

  function cambiar(campo: keyof FormularioRegistro, valor: string) {
    // Antes de tocar el formulario: Preact calcula el nuevo estado al momento, no al pintar.
    if (campo === "cuentahorasFin") {
      const vacio = valor.trim() === "";
      setFinManual(!vacio); // vaciarlo vuelve a activar el cálculo en el siguiente cambio de horas
      if (vacio) {
        setFormCrudo((f) => ({ ...f, cuentahorasFin: "" })); // se queda vacío mientras escribe
        setTocados((t) => new Set(t).add(campo));
        return;
      }
    }
    if (!editando && (campo === "horaInicio" || campo === "horaDespegue" || campo === "horaAterrizaje")) {
      // Se copia la hora a las siguientes (y ellas cuentan como tocadas, para validarlas).
      setForm((f) => cambiarHora(f, campo, valor));
    } else {
      setForm((f) => ({ ...f, [campo]: valor }));
    }
    setTocados((t) => new Set(t).add(campo));
    if (campo === "cuentahorasInicio") setInicioManual(true);
  }

  async function elegirAvion(valor: string) {
    if (valor === NUEVO) {
      setAvionNuevo(true);
      setForm((f) => ({
        ...f,
        avion: "",
        matricula: "",
        ...(inicioManual ? {} : { cuentahorasInicio: "" }),
      }));
      return;
    }
    const elegido = aviones.find((a) => a.matricula === valor);
    if (!elegido) return;
    setAvionNuevo(false);
    const inicio = inicioManual
      ? null
      : await propuestaInicio(elegido.matricula);
    setForm((f) => ({
      ...f,
      avion: elegido.avion,
      matricula: elegido.matricula,
      ...(inicio === null ? {} : { cuentahorasInicio: inicio }),
    }));
  }

  async function guardar(e: Event) {
    e.preventDefault();
    setIntentado(true);
    setFallo("");
    if (Object.keys(errores).length > 0) return;
    try {
      const ahora = new Date().toISOString();
      const registro = construirRegistro(
        form,
        original?.id ?? nuevoId(),
        ahora,
        original?.creadoEn,
      );
      await guardarRegistro(db, registro, original);
      borrarPizarra(); // la pizarra solo vale para este vuelo
      cerrar();
    } catch {
      setFallo("No se ha podido guardar. Inténtalo de nuevo.");
    }
  }

  async function borrar() {
    if (!original) return;
    try {
      await borrarRegistro(db, original.id);
      cerrar();
    } catch {
      setFallo("No se ha podido borrar. Inténtalo de nuevo.");
    }
  }

  const esVuelo = form.tipo === "vuelo";
  const errorEnDetalles =
    intentado &&
    !!(
      errores.tipoVuelo ||
      errores.aerodromoSalida ||
      errores.aerodromoLlegada ||
      errores.observaciones
    );
  const nombre = esVuelo ? "vuelo" : "mantenimiento";

  const ver = (campo: CampoFormulario) =>
    intentado || tocados.has(campo) ? errores[campo] : undefined;
  // El aviso de orden de horas espera a que el usuario toque el apagado (o intente guardar):
  // al escribir el encendido, las demás horas se copian iguales y aún no son un error.
  const errorHoras =
    intentado || tocados.has("horaFin") ? errores.horas : undefined;
  const seleccion = avionNuevo
    ? NUEVO
    : aviones.some((a) => a.matricula === form.matricula)
      ? form.matricula
      : "";

  return (
    <main>
      {pizarraAbierta && <Pizarra alVolver={cerrarPizarra} />}
      <div class="cabecera-editor">
        <button type="button" class="volver" onClick={pedirSalir}>
          ← Volver
        </button>
        <button type="button" class="accion-pizarra" onClick={abrirPizarra}>
          Pizarra
        </button>
      </div>
      {confirmandoSalida && (
        <section
          class="confirmacion"
          role="alertdialog"
          aria-label="Confirmar salida"
        >
          <p>Tienes cambios sin guardar. ¿Salir y descartarlos?</p>
          <div class="botones">
            <button type="button" onClick={() => setConfirmandoSalida(false)}>
              Seguir editando
            </button>
            <button type="button" class="peligro" onClick={cerrar}>
              Salir sin guardar
            </button>
          </div>
        </section>
      )}
      <h1>{`${editando ? "Editar" : "Nuevo"} ${nombre}`}</h1>
      <form class="formulario" onSubmit={guardar} noValidate>
        <div class="segmentos" role="group" aria-label="Tipo de registro">
          {(["vuelo", "mantenimiento"] as const).map((t) => (
            <button
              type="button"
              class={t === form.tipo ? "activa" : ""}
              aria-pressed={t === form.tipo}
              onClick={() => cambiar("tipo", t)}
            >
              {t === "vuelo" ? "Vuelo" : "Mantenimiento"}
            </button>
          ))}
        </div>

        <Campo etiqueta="Fecha" error={ver("fecha")}>
          <input
            type="date"
            value={form.fecha}
            max={hoy}
            onInput={(e) => cambiar("fecha", e.currentTarget.value)}
          />
        </Campo>

        <label class="campo">
          <span class="etiqueta">Avión</span>
          <select
            value={seleccion}
            onChange={(e) => elegirAvion(e.currentTarget.value)}
          >
            <option value="" disabled>
              Elige un avión…
            </option>
            {aviones.map((a) => (
              <option value={a.matricula}>
                {a.avion} · {a.matricula}
              </option>
            ))}
            <option value={NUEVO}>Otro avión…</option>
          </select>
        </label>
        {avionNuevo && (
          <>
            <Campo etiqueta="Modelo" error={ver("avion")}>
              <input
                type="text"
                value={form.avion}
                placeholder="Cessna 172"
                onInput={(e) => cambiar("avion", e.currentTarget.value)}
              />
            </Campo>
            <Campo etiqueta="Matrícula" error={ver("matricula")}>
              <input
                type="text"
                value={form.matricula}
                placeholder="EC-ABC"
                autocapitalize="characters"
                onInput={(e) => cambiar("matricula", e.currentTarget.value)}
              />
            </Campo>
          </>
        )}

        <Campo etiqueta="Hora de encendido" error={ver("horaInicio")}>
          <input
            type="time"
            value={form.horaInicio}
            onInput={(e) => cambiar("horaInicio", e.currentTarget.value)}
          />
        </Campo>
        <Campo
          etiqueta="Cuentahoras de inicio"
          error={ver("cuentahorasInicio")}
          ayuda={
            !inicioManual && form.cuentahorasInicio
              ? "Propuesto: cuentahoras final del último registro."
              : undefined
          }
        >
          <input
            type="text"
            inputMode="decimal"
            value={form.cuentahorasInicio}
            placeholder="1234,5"
            onInput={(e) => cambiar("cuentahorasInicio", e.currentTarget.value)}
          />
        </Campo>
        {esVuelo && (
          <>
            <Campo etiqueta="Hora de despegue" error={ver("horaDespegue")}>
              <input
                type="time"
                value={form.horaDespegue}
                onInput={(e) => cambiar("horaDespegue", e.currentTarget.value)}
              />
            </Campo>
            <Campo etiqueta="Hora de aterrizaje" error={ver("horaAterrizaje")}>
              <input
                type="time"
                value={form.horaAterrizaje}
                onInput={(e) =>
                  cambiar("horaAterrizaje", e.currentTarget.value)
                }
              />
            </Campo>
          </>
        )}
        <Campo etiqueta="Hora de apagado" error={ver("horaFin") ?? errorHoras}>
          <input
            type="time"
            value={form.horaFin}
            onInput={(e) => cambiar("horaFin", e.currentTarget.value)}
          />
        </Campo>
        <Campo etiqueta="Cuentahoras de fin" error={ver("cuentahorasFin")}>
          <input
            type="text"
            inputMode="decimal"
            value={form.cuentahorasFin}
            placeholder="1235,9"
            onInput={(e) => cambiar("cuentahorasFin", e.currentTarget.value)}
          />
        </Campo>
        {esVuelo && (
          <Campo etiqueta="Aterrizajes" error={ver("aterrizajes")}>
            <input
              type="text"
              inputMode="numeric"
              value={form.aterrizajes}
              placeholder="1"
              onInput={(e) => cambiar("aterrizajes", e.currentTarget.value)}
            />
          </Campo>
        )}
        {esVuelo && (
          <Campo etiqueta="Repostado (L, opcional)" error={ver("repostadoL")}>
            <input
              type="text"
              inputMode="decimal"
              value={form.repostadoL}
              placeholder="40,0"
              onInput={(e) => cambiar("repostadoL", e.currentTarget.value)}
            />
          </Campo>
        )}
        <Campo etiqueta="Consumido (L, opcional)" error={ver("consumidoL")}>
          <input
            type="text"
            inputMode="decimal"
            value={form.consumidoL}
            placeholder="28,0"
            onInput={(e) => cambiar("consumidoL", e.currentTarget.value)}
          />
        </Campo>

        <details
          class="detalles"
          open={detallesAbiertos || errorEnDetalles}
          onToggle={(e) => setDetallesAbiertos(e.currentTarget.open)}
        >
          <summary>Detalles (opcional)</summary>
          <div class="formulario">
            {esVuelo && (
              <>
                <Campo etiqueta="Tipo de vuelo" error={ver("tipoVuelo")}>
                  <select
                    value={form.tipoVuelo}
                    onChange={(e) =>
                      cambiar("tipoVuelo", e.currentTarget.value)
                    }
                  >
                    <option value="">Sin especificar</option>
                    {TIPOS_VUELO.map((t) => (
                      <option value={t}>{t}</option>
                    ))}
                  </select>
                </Campo>
                <Campo
                  etiqueta="Aeródromo de salida"
                  error={ver("aerodromoSalida")}
                >
                  <input
                    type="text"
                    value={form.aerodromoSalida}
                    placeholder="LECU"
                    autocapitalize="characters"
                    onInput={(e) =>
                      cambiar("aerodromoSalida", e.currentTarget.value)
                    }
                  />
                </Campo>
                <Campo
                  etiqueta="Aeródromo de llegada"
                  error={ver("aerodromoLlegada")}
                >
                  <input
                    type="text"
                    value={form.aerodromoLlegada}
                    placeholder="LEVS"
                    autocapitalize="characters"
                    onInput={(e) =>
                      cambiar("aerodromoLlegada", e.currentTarget.value)
                    }
                  />
                </Campo>
              </>
            )}
            <Campo
              etiqueta="Observaciones"
              error={ver("observaciones")}
              ayuda={
                esVuelo ? undefined : "Qué se comprobó en el mantenimiento."
              }
            >
              <textarea
                rows={3}
                value={form.observaciones}
                onInput={(e) => cambiar("observaciones", e.currentTarget.value)}
              />
            </Campo>
          </div>
        </details>

        {avisos.length > 0 && (
          <section class="avisos" aria-label="Avisos">
            {avisos.map((a) => (
              <p>⚠ {a}</p>
            ))}
          </section>
        )}

        <section class="calculo" aria-label="Cálculo en directo">
          <h2>Cálculo</h2>
          <dl>
            <dt>Tiempo de bloque</dt>
            <dd data-test="bloque">{vivo.bloque}</dd>
            <dt>Tiempo de vuelo</dt>
            <dd data-test="vuelo">{vivo.vuelo}</dd>
            <dt>Cuentahoras</dt>
            <dd data-test="cuentahoras">{vivo.cuentahoras}</dd>
            <dt>Consumo</dt>
            <dd data-test="consumo">{vivo.consumo}</dd>
          </dl>
        </section>

        {fallo && (
          <p class="error" role="alert">
            {fallo}
          </p>
        )}
        <button type="submit" class="guardar">
          {editando ? "Guardar cambios" : `Guardar ${nombre}`}
        </button>
        {editando && !confirmandoBorrado && (
          <button
            type="button"
            class="borrar"
            onClick={() => setConfirmandoBorrado(true)}
          >
            Borrar {nombre}
          </button>
        )}
        {editando && confirmandoBorrado && (
          <section
            class="confirmacion"
            role="alertdialog"
            aria-label="Confirmar borrado"
          >
            <p>¿Borrar este {nombre}? No se puede deshacer.</p>
            <div class="botones">
              <button
                type="button"
                onClick={() => setConfirmandoBorrado(false)}
              >
                Cancelar
              </button>
              <button type="button" class="peligro" onClick={borrar}>
                Sí, borrar
              </button>
            </div>
          </section>
        )}
      </form>
    </main>
  );
}
