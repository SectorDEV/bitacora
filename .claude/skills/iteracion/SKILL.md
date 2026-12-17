---
name: iteracion
description: Implementa una iteración de PLAN.md siguiendo el flujo de tests primero.
argument-hint: [número de iteración]
disable-model-invocation: true
---

Implementa la iteración $ARGUMENTS de PLAN.md:

1. Lee la iteración en PLAN.md y los criterios relacionados en SPEC.md.
2. Propónme en 5 líneas qué vas a hacer y espera mi confirmación.
3. Escribe primero los tests que reflejen esos criterios y comprueba que fallan.
4. Implementa lo mínimo para que pasen. Sin dependencias nuevas sin preguntarme.
5. Ejecuta npm test y npx tsc --noEmit; enséñame la salida.
6. Si la iteración toca cálculos, usa el agente revisor-calculos; si toca pantallas, el agente tester-movil. Corrige lo que encuentren.
7. Marca la iteración como hecha en PLAN.md y propón un mensaje de commit.
