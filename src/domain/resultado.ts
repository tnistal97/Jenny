// Respuesta de los servicios del servidor (src/server). Un error esperable (se pisan dos reservas,
// falta un dato) es un resultado con mensaje para mostrar; una excepción es una falla real.
export type Failure = {
  ok: false;
  /** Para decidir en el código: 'validacion', 'superposicion', 'no_encontrado'… */
  code: string;
  /** Para mostrar tal cual, en español claro. */
  message: string;
  /** Mensaje por campo del formulario. */
  fields?: Record<string, string>;
};
export type Result<T = undefined> = { ok: true; data: T } | Failure;

export const ok = <T>(data: T): Result<T> => ({ ok: true, data });
export const fail = (code: string, message: string, fields?: Record<string, string>): Failure => ({ ok: false, code, message, ...(fields ? { fields } : {}) });

/** Convierte los errores de zod en un mensaje por campo ("contacto.telefono" → texto). */
export function fromIssues(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): Failure {
  const fields: Record<string, string> = {};
  for (const issue of issues) fields[issue.path.map(String).join('.') || 'general'] ??= issue.message;
  return fail('validacion', 'Revisá los datos marcados.', fields);
}
