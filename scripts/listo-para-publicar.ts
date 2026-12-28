// Corre antes de armar el paquete para el servidor (scripts/empaquetar.mjs). Si falta algo imprescindible, corta: no se publica nada
// y sigue en línea la versión anterior. En una computadora solo avisa.
//   npm run listo            mira public/fotos. El empaquetador le pasa la carpeta que va a publicar.
import { existsSync, readdirSync } from 'node:fs';
import { seedPermission, seedPhotos, seedSite } from '../src/content/semilla';
import { isFullyAllowed } from '../src/domain/estados';

const TRABAJOS_PARA_LUCIR = 3;
const FOTOS = process.argv[2] ?? 'public/fotos';
const produccion = process.env.APP_ENV === 'produccion';
const conBase = process.env.CONTENIDO === 'base';
const falta: string[] = [];
const avisos: string[] = [];

// Nada que no tenga los dos permisos, o la decisión anotada de seguir mostrando lo que ya se veía, puede viajar con una dirección pública. Lo separa scripts/fotos/variantes.mjs; acá se cuenta
// lo que quedó de verdad en la carpeta que se publica.
const permitidas = seedPhotos().filter((f) => { const p = seedPermission(f.id); return p.persona !== 'rechazada' && p.autor !== 'rechazada' && (!!p.decision || isFullyAllowed({ subject: p.persona, author: p.autor })); });
const porDecision = permitidas.filter((f) => { const p = seedPermission(f.id); return !isFullyAllowed({ subject: p.persona, author: p.autor }); });
const nombre = (url: string) => url.split('/').at(-1)!;
const seVe = new Set(conBase ? [] : permitidas.flatMap((f) => [f.share, ...Object.values(f.views).flatMap((v) => v.files.flatMap((x) => [x.avif, x.webp]))].filter((x): x is string => !!x).map(nombre)));
const publicas = existsSync(FOTOS) ? readdirSync(FOTOS) : [];
const deMas = publicas.filter((f) => !seVe.has(f));
if (deMas.length && produccion) falta.push(`En ${FOTOS} hay ${deMas.length} archivos de fotos sin permiso (por ejemplo, ${deMas[0]}). Corré «npm run fotos» con APP_ENV=produccion.`);

if (conBase) avisos.push('El contenido y los permisos se controlan en el panel.');
else {
  const sitio = seedSite('publico');
  const { contacto, sitio: ajustes } = sitio.settings;
  if (!contacto.whatsapp) falta.push('No hay a dónde escribirle a Jenny: falta su WhatsApp en contenido/textos.json (ajustes → contacto).');
  if (!contacto.email) avisos.push('Falta un mail de Jenny: es por donde alguien puede pedir que se corrijan o se borren sus datos (contenido/textos.json, ajustes → contacto).');
  // Pocos trabajos no frenan nada: el sitio funciona sin ninguno, y sacar una foto porque alguien lo pidió no puede quedar trabado.
  if (sitio.projects.length < TRABAJOS_PARA_LUCIR) avisos.push(`Se ven ${sitio.projects.length} trabajos: ${permitidas.length} de ${seedPhotos().length} fotos se pueden mostrar. Se anotan en contenido/fotos/catalogo.json, en «permiso» de cada foto.`);
  if (porDecision.length) avisos.push(`${porDecision.length} fotos se muestran por decisión de quien es dueño del sitio, sin permiso escrito de quien aparece ni de quien la sacó: conviene conseguirlo. Para bajar una, «persona» o «autor» en «rechazada».`);
  if (seedPhotos().some((f) => seedPermission(f.id).hasta)) avisos.push('Hay fotos con un plazo («hasta»). En el sitio publicado no vale: hacen falta los dos permisos.');
  if (!ajustes.indexable) avisos.push('El sitio le pide a Google que no lo muestre (contenido/textos.json, ajustes → sitio → indexable).');
  if (!sitio.pages.inicio.photos.portada) avisos.push('La foto de portada elegida no se puede mostrar: en su lugar va la del primer trabajo.');
  const sinLeer = seedSite('todo').projects.filter((p) => p.notes.length > 0 && sitio.projects.some((x) => x.key === p.key && x.notes.length === 0));
  if (sinLeer.length) avisos.push(`${sinLeer.length === 1 ? 'Un trabajo sale' : `${sinLeer.length} trabajos salen`} sin las notas de ojos, piel y labios ni sus colores: falta que Jenny las lea (contenido/proyectos.json, «notasAprobadas»).`);
}

for (const a of avisos) console.log(`[listo] Aviso: ${a}`);
if (falta.length === 0) console.log('[listo] Se puede publicar.');
else {
  for (const f of falta) console.log(`[listo] Falta: ${f}`);
  if (produccion) { console.error('[listo] No se publica. Sigue en línea la versión anterior. Guía: ops/README.md'); process.exit(1); }
  console.log('[listo] Es una computadora: se arma igual, con todo marcado como pendiente.');
}
