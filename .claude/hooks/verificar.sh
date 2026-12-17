#!/bin/sh
# Hook Stop: ejecuta `npx tsc --noEmit` y `npm test`.
# Si alguno falla, escribe la salida por stderr y sale con código 2, lo que
# impide dar la tarea por terminada y devuelve la salida al modelo.

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

fallo=0
salida_tsc=$(npx --no-install tsc --noEmit 2>&1) || fallo=1
salida_test=$(npm test 2>&1) || fallo=1

if [ "$fallo" -ne 0 ]; then
  {
    echo "Verificación fallida: no des la tarea por terminada hasta que pasen el chequeo de tipos y los tests."
    echo
    echo "=== npx tsc --noEmit ==="
    echo "$salida_tsc" | tail -n 60
    echo
    echo "=== npm test ==="
    echo "$salida_test" | tail -n 60
  } >&2
  exit 2
fi

exit 0
