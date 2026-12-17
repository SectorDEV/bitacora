---
name: publicar
description: Publica una versión nueva de Bitácora en GitHub Pages.
argument-hint: [patch|minor|major]
disable-model-invocation: true
---

Publica una versión nueva de Bitácora (tipo de versión: $ARGUMENTS):

1. Comprueba que estás en main y que no hay cambios sin commit. Si los hay,
   para y pregúntame.
2. Ejecuta npm test, npm run test:e2e y npm run build. Si algo falla, para y
   enséñame la salida.
3. Sube la versión con npm version $ARGUMENTS (patch si no indico nada).
4. Añade a CHANGELOG.md una línea por cada cambio visible para el usuario
   desde la versión anterior.
5. Haz commit y pide mi confirmación antes de git push con las etiquetas.
6. Tras el push, consulta con gh el estado del workflow de despliegue y dime
   cuando esté publicado, con la dirección.
