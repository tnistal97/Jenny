// Corre antes de compilar para producción. Si falta algo imprescindible, corta: Netlify no publica y sigue en
// línea la versión anterior. En una vista previa solo avisa.
//   npm run listo
import { seedPermission, seedPhotos, seedSite } from '../src/content/semilla';
import { isFullyAllowed } from '../src/domain/estados';

const MIN_TRABAJOS = 3;
const produccion = process.env.CONTEXT ? process.env.CONTEXT === 'production' : process.env.APP_ENV === 'produccion';
if (process.env.CONTENIDO === 'base') { console.log('[listo] El contenido y los permisos se controlan en el panel.'); process.exit(0); }

/**
 * El mínimo de trabajos es para no estrenar un sitio vacío. Si el sitio nuevo ya está en línea no puede frenar nada: con tres
 * trabajos, sacar una foto porque alguien lo pidió dejaría publicada, justamente, la versión con la foto.
 */
async function yaEstaEnLinea(): Promise<boolean> {
  if (process.env.PUBLICAR_IGUAL === 'si') return true;
  const sitio = (process.env.URL ?? process.env.SITE_URL ?? '').replace(/\/+$/, '');
  if (!produccion || !sitio) return false;
  try {
    const r = await fetch(`${sitio}/api/salud/`, { signal: AbortSignal.timeout(8_000) });
    return typeof ((await r.json()) as { base?: unknown }).base === 'string'; // Esa dirección no existía en el sitio anterior.
  } catch { return false; }
}

const sitio = seedSite('publico');
const { contacto, sitio: ajustes } = sitio.settings;
const conBase = !!process.env.DATABASE_URL && (process.env.APP_SECRET?.length ?? 0) >= 32;
const permitidas = seedPhotos().filter((f) => { const p = seedPermission(f.id); return isFullyAllowed({ subject: p.persona, author: p.autor }); });

const falta: string[] = [];
const avisos: string[] = [];
if (sitio.projects.length < MIN_TRABAJOS) {
  const pocos = `Hay ${sitio.projects.length} trabajos con permiso para mostrarse y hacen falta ${MIN_TRABAJOS}. Se anotan en contenido/fotos/catalogo.json, en «permiso» de cada foto (${permitidas.length} de ${seedPhotos().length} lo tienen).`;
  if (await yaEstaEnLinea()) avisos.push(`${pocos} Se publica igual, porque el sitio ya está en línea y sacar una foto no puede quedar trabado.`);
  else falta.push(`${pocos} Si el sitio nuevo ya estaba publicado, cargá PUBLICAR_IGUAL=si y volvé a publicar.`);
}
if (!contacto.whatsapp && !conBase && process.env.FORMULARIOS !== 'netlify') falta.push('No hay a dónde escribirle a Jenny: falta su WhatsApp en contenido/textos.json (ajustes → contacto) o activar los formularios de Netlify.');
if (seedPhotos().some((f) => seedPermission(f.id).hasta)) avisos.push('Hay fotos con un plazo («hasta»). Sin panel no vale en el sitio publicado, porque nadie las bajaría ese día: hacen falta los dos permisos.');
if (!contacto.email) avisos.push('Falta un mail de Jenny: es por donde alguien puede pedir que se corrijan o se borren sus datos (contenido/textos.json, ajustes → contacto).');
if (!ajustes.indexable) avisos.push('El sitio le pide a Google que no lo muestre (contenido/textos.json, ajustes → sitio → indexable).');
if (!sitio.pages.inicio.photos.portada) avisos.push('La foto de portada elegida no tiene los dos permisos: en su lugar va la mejor de las que sí, o el nombre solo.');

const sinLeer = seedSite('todo').projects.filter((p) => p.notes.length > 0 && sitio.projects.some((x) => x.key === p.key && x.notes.length === 0));
if (sinLeer.length) avisos.push(`${sinLeer.length === 1 ? 'Un trabajo sale' : `${sinLeer.length} trabajos salen`} sin las notas de ojos, piel y labios ni sus colores: falta que Jenny las lea (contenido/proyectos.json, «notasAprobadas»).`);

for (const a of avisos) console.log(`[listo] Aviso: ${a}`);
if (falta.length === 0) console.log('[listo] Se puede publicar.');
else {
  for (const f of falta) console.log(`[listo] Falta: ${f}`);
  if (produccion) { console.error('[listo] No se publica. Sigue en línea la versión anterior. Guía: docs/tecnica/publicacion.md'); process.exit(1); }
  console.log('[listo] Es una vista previa: se arma igual, con todo marcado como pendiente.');
}
