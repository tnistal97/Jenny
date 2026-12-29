// Las anclas del sitio anterior. El servidor no las ve, así que se resuelven en el navegador.
/** Las de Inicio siguen siendo las mismas; solo cambió la del pie. */
export const ANCLAS_DE_INICIO: Record<string, string> = { '#footer': '#pie' };
/** Una categoría: /portfolio/#cat-beauty hoy es /portfolio/beauty/. */
export const categoriaDeAncla = (hash: string): string | undefined => /^#cat-([a-z]+)$/.exec(hash)?.[1];

// Las de los trabajos: /portfolio/#proj-…
// Van como huella y no como estaban, porque algunas llevaban el nombre de quien posó.
const TRABAJOS: Record<string, string> = {
  fpzud5: 'sombra-lila-metalizada',
  '1437jcc': 'cejas-hacia-arriba',
  '13g9r25': 'piel-satinada',
  dvd19x: 'labio-cacao-de-noche',
  '13f5f0q': 'labio-rosa-ladrillo',
  in03ao: 'labio-coral-a-pincel',
  '1wlpw3y': 'rubor-alto-y-linea-corta',
};

export function trabajoDeAncla(hash: string): string | undefined {
  const clave = /^#proj-([\w-]+)$/.exec(hash)?.[1];
  if (!clave) return undefined;
  let h = 2166136261;
  for (const c of clave) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return TRABAJOS[h.toString(36)];
}
