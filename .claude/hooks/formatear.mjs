// Hook PostToolUse (Edit|Write): formatea con Prettier el archivo editado.
// Recibe por stdin el JSON de la herramienta; la ruta está en tool_input.file_path.
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

let ruta;
try {
  ruta = JSON.parse(readFileSync(0, "utf8"))?.tool_input?.file_path;
} catch {
  process.exit(0); // entrada ilegible: no es asunto de este hook
}
if (!ruta) process.exit(0);

// --no-install: nunca descarga Prettier de la red, usa el del proyecto.
// --ignore-unknown: los tipos de archivo que Prettier no conoce se saltan sin error.
// Prettier respeta .gitignore y .prettierignore, así que dist/ y node_modules/ quedan fuera.
const resultado = spawnSync(
  "npx",
  ["--no-install", "prettier", "--write", "--ignore-unknown", ruta],
  { encoding: "utf8", cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd() },
);

if (resultado.status !== 0) {
  // Código 1: error no bloqueante. Típico: un archivo con sintaxis rota a medio editar.
  process.stderr.write(
    `Prettier no pudo formatear ${ruta}:\n${resultado.stderr || resultado.stdout}`,
  );
  process.exit(1);
}
