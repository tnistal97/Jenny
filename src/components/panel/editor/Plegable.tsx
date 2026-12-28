import type { ReactNode } from 'react';

/** Un grupo de datos que no hace falta para publicar: cerrado, cuenta en una línea lo que tiene. */
export function Plegable({ titulo, resumen, id, children }: { titulo: string; resumen?: ReactNode; id?: string; children: ReactNode }) {
  return (
    <details className="mas" id={id}>
      <summary><span><b>{titulo}</b>{resumen && <small>{resumen}</small>}</span></summary>
      <div className="dentro">{children}</div>
    </details>
  );
}
