// El contenido del repositorio convertido a los documentos del sitio. Se usa en dos lugares:
// - cuando no hay base de datos: el sitio se arma con esto (vistas previas y primer lanzamiento);
// - en la carga inicial de la base (scripts/contenido-importar.ts).
//
// Los tamaños de cada foto los prepara `npm run fotos` antes de compilar. El permiso de cada una está en
// contenido/fotos/catalogo.json: en producción se muestran solo las que lo tienen; en una vista previa van
// todas, para poder evaluarlas. Un trabajo que nadie acredita a Jenny no entra en ningún caso.
import catalogo from '@contenido/fotos/catalogo.json';
import datos from '@contenido/proyectos.json';
import textos from '@contenido/textos.json';
import { buildSite, type ImageView, type Site, type SitePhoto, type SourceDocument, UNMARKED_FACE } from '@/domain/sitio';
import { type Project, projectSchema } from '@/domain/contenido';
import { type AuthorPermission, canShowPhoto, type Craft, isFullyAllowed, type SubjectPermission, type Trait } from '@/domain/estados';
import { today } from '@/lib/fechas';
import indice from './fotos.generado.json';

interface SeedView { nombre: string; alt: string; ancho: number; alto: number; color: string; recorte: number[]; tamanos: Array<{ ancho: number; alto: number; archivos: { avif?: string; webp: string } }> }
const fotos = (indice as unknown as { fotos: Record<string, { foco: { x: number; y: number }; compartir: string | null; vistas: Record<string, SeedView> }> }).fotos;
const url = (archivo: string) => `/fotos/${archivo}`;
interface Ficha { id: string; ancho: number; mostrarHasta: number; recortes?: Array<{ id: string; mostrarHasta: number }> }
/** Sale del detalle real medido en cada foto; un encuadre sin medida propia hereda la proporción de la entera. */
function nitidez(id: string, vista: string, ancho: number): number {
  const f = (catalogo as unknown as Ficha[]).find((x) => x.id === id);
  return f ? (f.recortes?.find((r) => r.id === vista)?.mostrarHasta ?? Math.round(f.mostrarHasta * (ancho / f.ancho))) : Math.round(ancho * 0.66);
}
const cara = (id: string) => { const [x = 0.5, y = 0.35, width = UNMARKED_FACE] = (datos.fotos as Record<string, { cara?: number[] }>)[id.toUpperCase()]?.cara ?? []; return { x, y, width }; };
/** Un mechón de pelo, donde consta que lo peinó otra persona. En las demás fotos nadie lo dijo, así que no se marca. */
const PELO: Record<string, [number, number]> = { F03: [0.652, 0.53], F04: [0.594, 0.452] };
const recorte = ([x = 0, y = 0, width = 1, height = 1]: number[]) => (width === 1 && height === 1 ? null : { x, y, width, height });

const proyectos = { ...datos, proyectos: datos.proyectos.filter((p) => p.respaldo !== 'ninguno') };

export interface SeedPermission { persona: SubjectPermission; autor: AuthorPermission; constancia: string | null; hasta: string | null; /** Se muestra aunque falte el permiso, por decisión de quien es dueño del sitio. */ decision?: string | null }
/** `antes`: ya se veía en el sitio anterior. Una foto que nunca se mostró no puede entrar por el plazo provisorio. */
export function seedPermission(id: string): SeedPermission & { antes: boolean } {
  const f = (catalogo as unknown as Array<{ id: string; autorizacion?: string; permiso?: SeedPermission }>).find((x) => x.id === id);
  const antes = f?.autorizacion === 'publicada-antes';
  const p = f?.permiso ?? { persona: 'pendiente' as const, autor: 'pendiente' as const, constancia: null, hasta: null };
  return { ...p, hasta: antes ? p.hasta : null, decision: antes ? (p.decision ?? null) : null, antes };
}

export function seedPhotos(): SitePhoto[] {
  return Object.entries(fotos).map(([id, f]) => ({
    id, focal: f.foco, face: cara(id), share: f.compartir && url(f.compartir),
    views: Object.fromEntries(Object.entries(f.vistas).map(([vista, v]): [string, ImageView] => [vista, {
      name: v.nombre, alt: v.alt, width: v.ancho, height: v.alto, color: v.color, crop: recorte(v.recorte), sharp: nitidez(id, vista, v.ancho),
      files: v.tamanos.map((t) => ({ width: t.ancho, height: t.alto, avif: t.archivos.avif ? url(t.archivos.avif) : null, webp: url(t.archivos.webp) })),
    }])),
  }));
}

/** Los tipos de trabajo del portfolio, en orden. Aparecen como filtro cuando juntan los trabajos suficientes. */
const CATEGORIAS = datos.tipos.map((t) => ({ key: t.id, name: t.nombre, description: t.definicion, rule: t.exige }));

export function seedDocuments(): SourceDocument[] {
  const doc = (kind: SourceDocument['kind'], key: string, data: unknown): SourceDocument => ({ id: `${kind}:${key}`, kind, key, data });
  return [
    ...Object.entries(textos.ajustes).map(([key, values]) => doc('ajuste', key, { values })),
    ...CATEGORIAS.map(({ key, ...c }) => doc('categoria', key, c)),
    ...[...proyectos.proyectos].sort((a, b) => a.orden - b.orden).map((p) => doc('proyecto', p.slug, projectSchema.parse({
      title: p.titulo, word: p.palabra, summary: p.resumen, description: p.descripcion, category: p.tipo, traits: p.rasgos as Trait[],
      crafts: p.oficios as Craft[], date: p.fecha ? p.fecha.slice(0, 7) : null,
      photos: p.fotos.map((f) => ({ photoId: f.id.toLowerCase(), view: 'completa', caption: '' })),
      details: p.detalles.map((d) => ({ photoId: d.foto.toLowerCase(), view: `detalle-${d.rasgo}`, caption: d.epigrafe })),
      notes: [
        ...p.notas.map((n) => ({ trait: n.rasgo, text: n.texto, tone: n.tono, point: { photoId: n.foto.toLowerCase(), x: n.punto[0], y: n.punto[1] } })),
        ...p.fotos.flatMap((f) => { const pelo = PELO[f.id]; return p.aclaracion && pelo ? [{ trait: 'Peinado', text: p.aclaracion, other: true, point: { photoId: f.id.toLowerCase(), x: pelo[0], y: pelo[1] } }] : []; }),
      ],
      // Lo escribimos mirando la foto: no sale al público hasta que Jenny lo lea. Sin panel, se anota en proyectos.json.
      notesApproved: p.notasAprobadas,
      disclaimer: p.aclaracion,
      // El crédito de Jenny sale de `crafts`. Los demás viajan ocultos hasta que se verifiquen.
      credits: p.creditos.filter((c) => c.nombre !== 'Jenny Rojas').map((c) => ({ role: c.rol, name: c.nombre, account: c.cuenta, visible: c.verificado || ('visible' in c && c.visible === true) })),
      instagramUrl: p.instagram, showInstagram: !!p.instagram,
      audience: p.audiencia, story: p.relato ?? '',
      featured: p.destacado, related: p.relacionados.map((r) => ({ key: r.slug, reason: r.motivo })),
      // Con esto solo no alcanza: además tiene que haber un relato (ver `indexable` en domain/sitio.ts).
      seo: { title: p.seo.titulo, description: p.seo.descripcion, index: true },
      pending: p.pendientes,
    }))),
    ...textos.servicios.map(({ key, ...s }) => doc('servicio', key, s)),
    ...Object.entries(textos.paginas).map(([key, p]) => doc('pagina', key, p)),
    ...textos.preguntas.map((p, i) => doc('pregunta', `pregunta-${i + 1}`, p)),
  ];
}

/**
 * Qué fotos se pueden ver sin permiso:
 *   todo      en una computadora: todas, marcadas
 *   enlace    en una vista previa en internet, que abre cualquiera que tenga la dirección: solo las que ya se veían en el
 *             sitio anterior, marcadas. Una foto que nunca se publicó no sale por primera vez ahí
 *   publico   en el sitio publicado: ninguna
 */
export type Alcance = 'todo' | 'enlace' | 'publico';

/** El sitio completo sin base de datos. */
export function seedSite(alcance: Alcance = 'todo', hoy = today()): Site {
  const fotos = seedPhotos().flatMap((f): SitePhoto[] => {
    const p = seedPermission(f.id);
    // Un plazo lo tiene que hacer cumplir alguien. Sin panel la página queda fija y nadie la baja ese día: en el sitio publicado no vale.
    const permiso = { subject: p.persona, author: p.autor, provisionalUntil: alcance === 'publico' ? null : p.hasta, ownerDecision: p.decision, retired: false };
    const provisional = !isFullyAllowed(permiso) && !p.decision;
    if (canShowPhoto(permiso, hoy)) return [{ ...f, ...(provisional ? { provisional } : {}) }];
    if (alcance === 'publico' || (alcance === 'enlace' && !p.antes) || p.persona === 'rechazada' || p.autor === 'rechazada') return [];
    return [{ ...f, blocked: true }];
  });
  const visibles = new Map(fotos.map((f) => [f.id, f]));
  // En un trabajo la foto es el contenido, y el texto habla de todas: si falta una, espera. La misma regla que al publicar desde el panel.
  const documentos = seedDocuments().filter((d) => d.kind !== 'proyecto' || (d.data as Project).photos.every((f) => visibles.has(f.photoId)));
  return buildSite('semilla', documentos, visibles, alcance !== 'publico');
}
