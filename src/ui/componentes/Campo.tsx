import type { ComponentChildren } from "preact";

interface Props {
  etiqueta: string;
  error?: string | undefined;
  ayuda?: string;
  children: ComponentChildren;
}

/** Etiqueta + control + mensaje de error junto al campo. */
export function Campo({ etiqueta, error, ayuda, children }: Props) {
  return (
    <label class={error ? "campo con-error" : "campo"}>
      <span class="etiqueta">{etiqueta}</span>
      {children}
      {ayuda && !error && <span class="ayuda">{ayuda}</span>}
      {error && (
        <span class="error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}
