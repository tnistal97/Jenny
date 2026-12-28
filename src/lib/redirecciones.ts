// Las direcciones del sitio anterior que alguien pudo guardar. /portfolio/ y / quedan igual; las anclas viejas
// (#proj-…) se resuelven en el navegador (src/lib/anclas.ts); /admin/ da 404 a propósito.
import datos from '../../contenido/proyectos.json';
import respaldo from '../../contenido/fotos/respaldo.json';

/** Fotos que no se vuelven a publicar: su dirección vieja da 404 para que también la olvide Google. */
const RETIRADAS = new Set(['f08']);

/** Dirección vieja de cada foto → clave del trabajo donde está hoy. Vacía si ese trabajo no se muestra. */
export const fotosViejas: Record<string, string> = Object.fromEntries(respaldo.flatMap(({ archivo, rutas_anteriores: rutas }) => {
  const id = archivo.slice(0, 3);
  if (RETIRADAS.has(id)) return [];
  const trabajo = datos.proyectos.find((p) => p.respaldo !== 'ninguno' && p.fotos.some((f) => f.id.toLowerCase() === id));
  return rutas.map((ruta) => [ruta, trabajo?.slug ?? '']);
}));
