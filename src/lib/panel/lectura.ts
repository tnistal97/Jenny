// Lo que leen las pantallas del panel, ya resumido. Las reglas y los cambios están en src/server: acá no hay
// ninguno.
import 'server-only';
import { and, count, eq, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { getDb } from '@/db/client';
import { documents, inquiries } from '@/db/schema';
import { parseSettings, photoIdsIn, type Settings } from '@/domain/contenido';
import { DOCUMENT_KINDS, isFullyAllowed } from '@/domain/estados';
import { readSettings } from '@/server/ajustes';
import { readAgenda } from '@/server/agenda';
import { type InquiryItem, listInquiries } from '@/server/consultas';
import { type DocumentView, getDocument, hasDocuments, listDocuments, missingToPublish } from '@/server/documentos';
import { contactSummary } from '@/server/eventos';
import { listPhotos, staticPhotosOnline, type PanelPhoto } from '@/server/fotos/gestion';
import { addDays, today, toLocal } from '@/lib/fechas';
import type { Abierto } from './documento';
import { type Foto, type FotoParaElegir, paraElegir, sinFecha } from './fotos';
import { type Editable, esEditable, nombreDe, rutaDe } from './tipos';

/** Consultas que todavía no miró. */
export async function contarNuevas(): Promise<number> {
  const [r] = await getDb().select({ n: count() }).from(inquiries).where(and(eq(inquiries.status, 'nueva'), eq(inquiries.suspicious, false)));
  return r?.n ?? 0;
}

/** Una sola consulta por pedido, aunque la pregunten la página y el menú. */
export const hayContenido = cache(hasDocuments);
/**
 * Con la base vacía, lo único que se puede hacer es la carga inicial: un trabajo o un ajuste suelto haría que el
 * sitio deje de mostrar el contenido del repositorio y quede en blanco.
 */
export async function pedirCarga(): Promise<void> {
  if (!(await hayContenido())) redirect('/panel/carga/');
}

export const leerAjustes = async (): Promise<Settings> => parseSettings(await readSettings());

export type Plazo = { fotos: number; hasta: string } | null;
/** Fotos en uso que no se pueden mostrar, las que se ven por la decisión anotada, sin el permiso escrito, y las que se ven por un plazo. */
export function revisarFotos(fotos: readonly PanelPhoto[]): { bloqueadas: PanelPhoto[]; pedir: number; plazo: Plazo } {
  const enUso = fotos.filter((f) => f.usedIn.length > 0);
  const sinConstancia = enUso.filter((f) => f.blockers.length === 0 && !isFullyAllowed({ subject: f.subjectPermission, author: f.authorPermission }));
  const aPlazo = sinConstancia.filter((f) => f.provisionalUntil && !f.ownerDecision);
  const hasta = aPlazo.map((f) => f.provisionalUntil!).sort()[0];
  return { bloqueadas: enUso.filter((f) => f.blockers.length > 0), pedir: sinConstancia.filter((f) => f.ownerDecision).length, plazo: hasta ? { fotos: aPlazo.length, hasta } : null };
}

export interface SinPublicar { id: string; nombre: string; tipo: string; ruta: string; nuevo: boolean; cuando: string }
async function leerSinPublicar(): Promise<SinPublicar[]> {
  const out: SinPublicar[] = [];
  for (const kind of DOCUMENT_KINDS.filter(esEditable)) {
    for (const d of await listDocuments(kind)) if (d.pendingChanges) out.push({ id: d.id, nombre: nombreDe(kind, d.key, d.draft), tipo: kind, ruta: rutaDe(kind, d), nuevo: d.published === null, cuando: d.updatedAt.toISOString() });
  }
  return out.sort((a, b) => b.cuando.localeCompare(a.cuando));
}

export interface Faltante { titulo: string; detalle: string; /** Nula: no se resuelve desde el panel. */ ruta: string | null }
async function leerFaltantes(ajustes: Settings, fotos: readonly PanelPhoto[], duena: boolean): Promise<Faltante[]> {
  const inicio = await getDocument('pagina', 'inicio');
  const portada = inicio?.draft.photos.portada;
  const foto = portada && fotos.find((f) => f.id === portada.photoId);
  const firme = !!foto && foto.blockers.length === 0 && (!!foto.ownerDecision || isFullyAllowed({ subject: foto.subjectPermission, author: foto.authorPermission }));
  return [
    ...(staticPhotosOnline() ? [duena
      ? { titulo: 'Avisale a quien mantiene el sitio', detalle: 'Le falta el último paso de la puesta en marcha. Hasta que lo haga, una foto de la carga inicial que retires se puede seguir abriendo con su dirección vieja.', ruta: null }
      : { titulo: 'Cerrar la puesta en marcha', detalle: 'Las fotos de la carga inicial siguen también en su dirección vieja. Alcanza con volver a publicar: bash ops/desplegar.sh.', ruta: null }] : []),
    ...(ajustes.contacto.whatsapp ? [] : [{ titulo: 'Tu WhatsApp', detalle: 'Sin el número, el sitio muestra un formulario en lugar de abrir el chat.', ruta: '/panel/mas/ajustes/contacto/' }]),
    ...(firme ? [] : [{ titulo: 'La foto de portada', detalle: portada ? 'La elegida se muestra por un plazo: en la portada va una con los dos permisos.' : 'Es lo primero que se ve. Va una con los dos permisos.', ruta: '/panel/mas/textos/inicio/' }]),
    ...(ajustes.contacto.email ? [] : [{ titulo: 'Tu email', detalle: 'Las agencias y las productoras escriben por mail.', ruta: '/panel/mas/ajustes/contacto/' }]),
    ...(ajustes.sitio.indexable ? [] : [{ titulo: 'Aparecer en Google', detalle: 'Está apagado. Prendelo cuando el sitio esté listo.', ruta: '/panel/mas/ajustes/sitio/' }]),
  ];
}

export async function leerInicio(duena: boolean) {
  const ajustes = await leerAjustes();
  const fotos = await listPhotos();
  const abiertas: InquiryItem[] = duena ? (await listInquiries({ view: 'abiertas' })).items : [];
  const hoy = today();
  const agenda = duena && ajustes.modulos.agenda ? (await readAgenda(hoy, addDays(hoy, 21))).bookings.filter((b) => b.status !== 'cancelada').slice(0, 4) : null;
  return {
    nuevas: abiertas.filter((c) => c.status === 'nueva'),
    ...revisarFotos(fotos),
    sinPublicar: await leerSinPublicar(),
    faltantes: await leerFaltantes(ajustes, fotos, duena),
    agenda: agenda?.map((b) => ({ id: b.id, titulo: b.title, estado: b.status, dia: toLocal(b.startsAt).date, desde: b.startsAt })) ?? null,
    resumen: await contactSummary(30),
  };
}

export const leerFotosParaElegir = async (): Promise<FotoParaElegir[]> => (await listPhotos()).filter((f) => f.views.length > 0).map(paraElegir);

/** Cuántos hay archivados de un tipo. */
export async function contarArchivados(kind: (typeof DOCUMENT_KINDS)[number]): Promise<number> {
  const [r] = await getDb().select({ n: count() }).from(documents).where(and(eq(documents.kind, kind), sql`${documents.archivedAt} is not null`));
  return r?.n ?? 0;
}

/** Un documento listo para editar en el navegador. */
export const abrir = async <K extends Editable>(d: DocumentView<K>): Promise<Abierto<K>> => ({
  id: d.id, kind: d.kind, key: d.key, draft: d.draft, publicado: d.published !== null, pendientes: d.pendingChanges, archivado: d.archivedAt !== null, revision: d.revision,
  faltan: await missingToPublish(d.kind, d.draft, undefined, d.key),
});
export const fotosDe = async (contenido: unknown): Promise<Foto[]> => (await listPhotos({ ids: [...photoIdsIn(contenido)].filter((id) => /^[0-9a-f-]{36}$/.test(id)) })).map(sinFecha);

export interface Lugar { ruta: string; nombre: string; /** Para usarlo dentro de una frase. */ dicho: string; publicado: boolean }
/** Los trabajos y las páginas donde está una foto. */
export async function lugaresDe(usos: PanelPhoto['usedIn']): Promise<Lugar[]> {
  const out: Lugar[] = [];
  for (const u of usos) {
    if (!esEditable(u.kind)) continue;
    const d = await getDocument(u.kind, u.key);
    if (!d) continue;
    const nombre = nombreDe(u.kind, d.key, d.draft);
    out.push({ ruta: rutaDe(u.kind, d), nombre: u.kind === 'pagina' ? `Página «${nombre}»` : nombre, dicho: u.kind === 'pagina' ? `la página «${nombre}»` : `«${nombre}»`, publicado: u.published });
  }
  return out;
}
