import { useEffect } from "preact/hooks";
import { useRegisterSW } from "virtual:pwa-register/preact";

const CADA_HORA = 60 * 60 * 1000;
const OCULTAR_AVISO_SIN_CONEXION = 6000;

/**
 * Avisos del service worker: "ya funciona sin conexión" la primera vez, y "hay una versión
 * nueva" cuando se publica otra. La actualización la decide el usuario, para no recargar la
 * app a mitad de rellenar un formulario.
 */
export function AvisoPwa() {
  const {
    needRefresh: [hayVersionNueva, setHayVersionNueva],
    offlineReady: [listaSinConexion, setListaSinConexion],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registro) {
      // Con la app abierta mucho tiempo, busca versiones nuevas cada hora (si hay conexión).
      if (registro)
        setInterval(() => navigator.onLine && registro.update(), CADA_HORA);
    },
  });

  // El aviso informativo se quita solo: no debe tapar el formulario. El de versión nueva espera al usuario.
  useEffect(() => {
    if (!listaSinConexion) return;
    const t = setTimeout(() => setListaSinConexion(false), OCULTAR_AVISO_SIN_CONEXION);
    return () => clearTimeout(t);
  }, [listaSinConexion]);

  if (!hayVersionNueva && !listaSinConexion) return null;

  return (
    <section class="aviso-pwa" role="status">
      {hayVersionNueva ? (
        <>
          <p>
            <strong>Hay una versión nueva de Bitácora.</strong> Al actualizar se
            recarga la app: guarda antes lo que estés escribiendo.
          </p>
          <div class="botones">
            <button type="button" onClick={() => setHayVersionNueva(false)}>
              Más tarde
            </button>
            <button
              type="button"
              class="primario"
              onClick={() => updateServiceWorker(true)}
            >
              Actualizar
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            <strong>Bitácora ya funciona sin conexión.</strong> Puedes usarla en
            modo avión.
          </p>
          <div class="botones">
            <button type="button" onClick={() => setListaSinConexion(false)}>
              Entendido
            </button>
          </div>
        </>
      )}
    </section>
  );
}
