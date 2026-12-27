// La primera visita después de publicar puede ver lo anterior: esas visitas las hace el panel. Casi todo cambio se ve también
// en Inicio y en Trabajos.
export function estrenar(ruta = '/') {
  for (const r of new Set([ruta.replace(/#.*$/, ''), '/', '/portfolio/'])) void fetch(r, { credentials: 'omit', cache: 'no-store' }).catch(() => {});
}
