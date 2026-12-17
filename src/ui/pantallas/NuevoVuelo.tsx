import { useEffect, useMemo, useState } from "preact/hooks";
import type { BitacoraDB, Avion } from "../../data/db";
import { guardarRegistro, listarAviones, ultimoAvion, ultimoVuelo } from "../../data/repositorio";
import {
  calculoVivo,
  construirVuelo,
  cuentahorasATexto,
  formularioVacio,
  validarFormulario,
  type CampoFormulario,
  type FormularioVuelo,
} from "../../domain/formulario";
import { Campo } from "../componentes/Campo";
import { hoyLocal } from "../fecha";

const NUEVO = "__nuevo__";
const CAMPOS_HORA: CampoFormulario[] = ["horaInicio", "horaDespegue", "horaAterrizaje", "horaFin"];

export function NuevoVuelo({ db }: { db: BitacoraDB }) {
  const hoy = hoyLocal();
  const [form, setForm] = useState<FormularioVuelo>(() => formularioVacio(hoy));
  const [aviones, setAviones] = useState<Avion[]>([]);
  const [avionNuevo, setAvionNuevo] = useState(false);
  const [tocados, setTocados] = useState<Set<CampoFormulario>>(new Set());
  const [intentado, setIntentado] = useState(false);
  const [inicioManual, setInicioManual] = useState(false);
  const [guardado, setGuardado] = useState("");
  const [fallo, setFallo] = useState("");

  const { errores, avisos } = useMemo(() => validarFormulario(form, hoy), [form, hoy]);
  const vivo = useMemo(() => calculoVivo(form), [form]);

  /** Cuentahoras de inicio propuesto: el de fin del último vuelo de esa matrícula. */
  async function propuestaInicio(matricula: string): Promise<string> {
    const ultimo = await ultimoVuelo(db, matricula);
    return ultimo ? cuentahorasATexto(ultimo.cuentahorasFin) : "";
  }

  useEffect(() => {
    (async () => {
      const lista = await listarAviones(db);
      setAviones(lista);
      const ultimo = await ultimoAvion(db);
      if (ultimo) {
        const inicio = await propuestaInicio(ultimo.matricula);
        setForm((f) => ({ ...f, avion: ultimo.avion, matricula: ultimo.matricula, cuentahorasInicio: inicio }));
      } else if (lista.length === 0) {
        setAvionNuevo(true);
      }
    })();
  }, []);

  function cambiar(campo: keyof FormularioVuelo, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor }));
    setTocados((t) => new Set(t).add(campo));
    setGuardado("");
    if (campo === "cuentahorasInicio") setInicioManual(true);
  }

  async function elegirAvion(valor: string) {
    if (valor === NUEVO) {
      setAvionNuevo(true);
      setForm((f) => ({ ...f, avion: "", matricula: "", ...(inicioManual ? {} : { cuentahorasInicio: "" }) }));
      return;
    }
    const elegido = aviones.find((a) => a.matricula === valor);
    if (!elegido) return;
    setAvionNuevo(false);
    const inicio = inicioManual ? null : await propuestaInicio(elegido.matricula);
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
      const vuelo = construirVuelo(form, crypto.randomUUID(), ahora);
      await guardarRegistro(db, vuelo);
      setAviones(await listarAviones(db));
      setAvionNuevo(false);
      // Formulario listo para el siguiente vuelo, con el mismo avión y su cuentahoras.
      setForm({
        ...formularioVacio(hoy),
        avion: vuelo.avion,
        matricula: vuelo.matricula,
        cuentahorasInicio: cuentahorasATexto(vuelo.cuentahorasFin),
      });
      setTocados(new Set());
      setIntentado(false);
      setInicioManual(false);
      setGuardado(`Vuelo guardado (${vuelo.matricula}, ${vuelo.fecha}).`);
    } catch {
      setFallo("No se ha podido guardar. Inténtalo de nuevo.");
    }
  }

  const ver = (campo: CampoFormulario) =>
    intentado || tocados.has(campo) ? errores[campo] : undefined;
  const errorHoras = intentado || CAMPOS_HORA.some((c) => tocados.has(c)) ? errores.horas : undefined;
  const seleccion = avionNuevo ? NUEVO : aviones.some((a) => a.matricula === form.matricula) ? form.matricula : "";

  return (
    <main>
      <h1>Nuevo vuelo</h1>
      <form class="formulario" onSubmit={guardar} noValidate>
        <Campo etiqueta="Fecha" error={ver("fecha")}>
          <input type="date" value={form.fecha} max={hoy} onInput={(e) => cambiar("fecha", e.currentTarget.value)} />
        </Campo>

        <label class="campo">
          <span class="etiqueta">Avión</span>
          <select value={seleccion} onChange={(e) => elegirAvion(e.currentTarget.value)}>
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
              <input type="text" value={form.avion} placeholder="Cessna 172" onInput={(e) => cambiar("avion", e.currentTarget.value)} />
            </Campo>
            <Campo etiqueta="Matrícula" error={ver("matricula")}>
              <input type="text" value={form.matricula} placeholder="EC-ABC" autocapitalize="characters" onInput={(e) => cambiar("matricula", e.currentTarget.value)} />
            </Campo>
          </>
        )}

        <Campo etiqueta="Hora de inicio" error={ver("horaInicio")}>
          <input type="time" value={form.horaInicio} onInput={(e) => cambiar("horaInicio", e.currentTarget.value)} />
        </Campo>
        <Campo
          etiqueta="Cuentahoras de inicio"
          error={ver("cuentahorasInicio")}
          ayuda={!inicioManual && form.cuentahorasInicio ? "Propuesto: cuentahoras final del último vuelo." : undefined}
        >
          <input type="text" inputMode="decimal" value={form.cuentahorasInicio} placeholder="1234,5" onInput={(e) => cambiar("cuentahorasInicio", e.currentTarget.value)} />
        </Campo>
        <Campo etiqueta="Hora de despegue" error={ver("horaDespegue")}>
          <input type="time" value={form.horaDespegue} onInput={(e) => cambiar("horaDespegue", e.currentTarget.value)} />
        </Campo>
        <Campo etiqueta="Hora de aterrizaje" error={ver("horaAterrizaje")}>
          <input type="time" value={form.horaAterrizaje} onInput={(e) => cambiar("horaAterrizaje", e.currentTarget.value)} />
        </Campo>
        <Campo etiqueta="Hora de fin" error={ver("horaFin") ?? errorHoras}>
          <input type="time" value={form.horaFin} onInput={(e) => cambiar("horaFin", e.currentTarget.value)} />
        </Campo>
        <Campo etiqueta="Cuentahoras de fin" error={ver("cuentahorasFin")}>
          <input type="text" inputMode="decimal" value={form.cuentahorasFin} placeholder="1235,9" onInput={(e) => cambiar("cuentahorasFin", e.currentTarget.value)} />
        </Campo>
        <Campo etiqueta="Repostado (L, opcional)" error={ver("repostadoL")}>
          <input type="text" inputMode="decimal" value={form.repostadoL} placeholder="40,0" onInput={(e) => cambiar("repostadoL", e.currentTarget.value)} />
        </Campo>
        <Campo etiqueta="Consumido (L)" error={ver("consumidoL")}>
          <input type="text" inputMode="decimal" value={form.consumidoL} placeholder="28,0" onInput={(e) => cambiar("consumidoL", e.currentTarget.value)} />
        </Campo>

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

        {fallo && <p class="error" role="alert">{fallo}</p>}
        {guardado && <p class="ok" role="status">{guardado}</p>}
        <button type="submit" class="guardar">Guardar vuelo</button>
      </form>
    </main>
  );
}
