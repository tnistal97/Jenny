// Todo lo que se puede hacer desde el panel, en una sola lista. Cada acción dice qué recibe y quién la puede
// usar; POST /api/panel/accion/ la busca por nombre. No son Server Actions a propósito: el celular de Jenny
// deja el panel abierto durante días y esas direcciones cambian con cada publicación.
import 'server-only';
import { z } from 'zod';
import { SETTINGS_KEYS } from '@/domain/contenido';
import { ADMIN_ROLES, BOOKING_STATUSES, DOCUMENT_KINDS, INQUIRY_STATUSES } from '@/domain/estados';
import { fail, ok, type Result } from '@/domain/resultado';
import { removeBlock, saveBlock, saveBooking, setBookingStatus } from '../agenda';
import { saveSettings } from '../ajustes';
import { changeOwnPassword, revokeOtherSessions, revokeSession, type Session } from '../auth';
import { sendTestPush, subscribePush, unsubscribePush } from '../avisos';
import { changeStatus, createManualInquiry, erasePerson, resolveSuspicious, updateInquiry } from '../consultas';
import { createDocument, discardDraft, hasDocuments, listVersions, missingToPublish, publishDocuments, renameKey, reorderDocuments, restoreVersion, saveDraft, setArchived, unpublishDocument } from '../documentos';
import { siteUrl } from '../env';
import { deletePhoto, finishUpload, listPhotos, removeView, renderPhotoView, restorePhoto, retirePhoto, updatePhotos } from '../fotos/gestion';
import { importDocuments, importPhoto } from '../importar';
import { downloadPass } from '../respaldo';
import { getSite } from '../sitio';
import { confirmIdentity, confirmSecondFactorSetup, inviteUser, regenerateRecoveryCodes, setUserDisabled, startSecondFactorSetup } from '../usuarios';

interface Opciones { /** Muestra o cambia datos de clientas: `soporte` no puede. */ duena?: boolean; /** Disponible antes de activar el segundo paso. */ setup?: boolean }
interface Accion<S extends z.ZodType, R> extends Opciones { schema: S; run(datos: z.output<S>, session: Session): Promise<Result<R>> }
const accion = <S extends z.ZodType, R>(schema: S, run: Accion<S, R>['run'], opciones: Opciones = {}): Accion<S, R> => ({ schema, run, ...opciones });

const id = z.uuid();
const kind = z.enum(DOCUMENT_KINDS);
const identidad = z.object({ password: z.string().min(1, 'Escribí tu contraseña.').max(200), code: z.string().trim().min(1, 'Escribí el código.').max(20) });
const abierto = z.record(z.string(), z.unknown());

export const ACCIONES = {
  // ── contenido
  'documento.crear': accion(z.object({ kind, key: z.string().max(120), draft: abierto }), (d, s) => conCarga(() => createDocument(s.actor, d.kind, d).then((r) => (r.ok ? ok({ id: r.data.id, key: r.data.key }) : r)))),
  'documento.guardar': accion(z.object({ id, kind, draft: abierto, revision: z.number().int().optional() }), async (d, s) => {
    const r = await saveDraft(s.actor, d.id, d.kind, d.draft, d.revision);
    return r.ok ? ok({ revision: r.data.revision, pendingChanges: r.data.pendingChanges, missing: await missingToPublish(d.kind, r.data.draft, undefined, r.data.key) }) : r;
  }),
  'documento.publicar': accion(z.object({ ids: z.array(id).min(1).max(60) }), (d, s) => publishDocuments(s.actor, d.ids)),
  'documento.ocultar': accion(z.object({ id }), (d, s) => unpublishDocument(s.actor, d.id)),
  'documento.descartar': accion(z.object({ id }), (d, s) => discardDraft(s.actor, d.id)),
  'documento.versiones': accion(z.object({ id }), async (d) => ok((await listVersions(d.id)).map((v) => ({ ...v, createdAt: v.createdAt.toISOString() })))),
  'documento.restaurar': accion(z.object({ id, version: z.number().int().positive() }), (d, s) => restoreVersion(s.actor, d.id, d.version)),
  'documento.archivar': accion(z.object({ id, archived: z.boolean() }), (d, s) => setArchived(s.actor, d.id, d.archived)),
  'documento.ordenar': accion(z.object({ kind, ids: z.array(id).max(500) }), (d, s) => reorderDocuments(s.actor, d.kind, d.ids)),
  'documento.direccion': accion(z.object({ id, key: z.string().max(120) }), (d, s) => renameKey(s.actor, d.id, d.key)),
  'ajustes.guardar': accion(z.object({ key: z.enum(SETTINGS_KEYS as [string, ...string[]]), values: abierto }), async (d, s) => (d.key === 'contacto' && s.user.role !== 'duena'
    ? fail('sin_permiso', 'El contacto lo cambia solo Jenny: es a donde le escriben las clientas.') : conCarga(() => saveSettings(s.actor, d.key as (typeof SETTINGS_KEYS)[number], d.values)))),

  // ── fotos
  'foto.terminar': accion(z.object({ upload: id, parts: z.number().int() }), (d, s) => finishUpload(s.actor, d.upload, d.parts)),
  'foto.preparar': accion(z.object({ id, view: abierto.default({}) }), (d, s) => renderPhotoView(s.actor, d.id, d.view)),
  'foto.quitarDetalle': accion(z.object({ id, view: z.string().max(40) }), (d, s) => removeView(s.actor, d.id, d.view)),
  'foto.guardar': accion(z.object({ ids: z.array(id).min(1).max(40), fields: abierto }), (d, s) => updatePhotos(s.actor, d.ids, d.fields)),
  'foto.retirar': accion(z.object({ id, reason: z.string().max(200).default('') }), (d, s) => retirePhoto(s.actor, d.id, d.reason)),
  'foto.recuperar': accion(z.object({ id }), (d, s) => restorePhoto(s.actor, d.id)),
  'foto.borrar': accion(z.object({ id }), (d, s) => deletePhoto(s.actor, d.id)),
  'foto.ver': accion(z.object({ ids: z.array(id).max(60) }), async (d) => ok((await listPhotos({ ids: d.ids })).map(({ createdAt, ...f }) => ({ ...f, createdAt: createdAt.toISOString() })))),

  // ── consultas
  'consulta.estado': accion(z.object({ id, status: z.enum(INQUIRY_STATUSES), note: z.string().max(1000).nullish() }), (d, s) => changeStatus(s.actor, d.id, d.status, d.note), { duena: true }),
  'consulta.guardar': accion(z.object({ id, fields: abierto }), (d, s) => updateInquiry(s.actor, d.id, d.fields), { duena: true }),
  'consulta.cargar': accion(abierto, (d, s) => createManualInquiry(s.actor, d), { duena: true }),
  'consulta.sospechosa': accion(z.object({ id, real: z.boolean() }), (d, s) => resolveSuspicious(s.actor, d.id, d.real), { duena: true }),
  'consulta.suprimir': accion(z.object({ id, identity: identidad }), async (d, s) => { const p = await confirmIdentity(s.actor, d.identity); return p.ok ? erasePerson(s.actor, d.id) : p; }, { duena: true }),

  // ── agenda: con el módulo apagado no responde
  'agenda.guardar': accion(z.object({ id: id.nullable(), booking: abierto }), (d, s) => conAgenda(() => saveBooking(s.actor, d.id, d.booking)), { duena: true }),
  'agenda.estado': accion(z.object({ id, status: z.enum(BOOKING_STATUSES) }), (d, s) => conAgenda(() => setBookingStatus(s.actor, d.id, d.status)), { duena: true }),
  'agenda.bloquear': accion(abierto, (d, s) => conAgenda(() => saveBlock(s.actor, d)), { duena: true }),
  'agenda.desbloquear': accion(z.object({ id }), (d, s) => conAgenda(() => removeBlock(s.actor, d.id)), { duena: true }),

  // ── avisos
  'avisos.activar': accion(abierto, (d, s) => subscribePush(s.actor, d), { duena: true }),
  'avisos.desactivar': accion(z.object({ endpoint: z.string().max(1000) }), (d, s) => unsubscribePush(s.actor, d.endpoint), { duena: true }),
  'avisos.probar': accion(z.object({}), (_, s) => sendTestPush(s.actor), { duena: true }),

  // ── acceso
  'acceso.contrasena': accion(z.object({ current: z.string().max(200), next: z.string().max(200) }), (d) => changeOwnPassword(d)),
  'acceso.codigo.empezar': accion(z.object({}), (_, s) => startSecondFactorSetup(s.actor), { setup: true }),
  'acceso.codigo.confirmar': accion(z.object({ code: z.string().max(20) }), (d, s) => confirmSecondFactorSetup(s.actor, d.code), { setup: true }),
  'acceso.codigo.recuperacion': accion(identidad, (d, s) => regenerateRecoveryCodes(s.actor, d)),
  'acceso.sesion.cerrar': accion(z.object({ id }), (d, s) => revokeSession(s, d.id)),
  'acceso.sesion.cerrarOtras': accion(z.object({}), (_, s) => revokeOtherSessions(s)),
  'acceso.invitar': accion(z.object({ name: z.string().max(80), email: z.string().max(160), role: z.enum(ADMIN_ROLES), identity: identidad }), async (d, s) => {
    const p = await confirmIdentity(s.actor, d.identity);
    if (!p.ok) return p;
    const r = await inviteUser(s.actor, d);
    return r.ok ? ok({ url: `${siteUrl()}${r.data.path}` }) : r;
  }, { duena: true }),
  'acceso.persona': accion(z.object({ id, disabled: z.boolean() }), (d, s) => (d.id === s.user.id ? Promise.resolve(fail('propia', 'No podés sacarte el acceso a vos.')) : setUserDisabled(s.actor, d.id, d.disabled)), { duena: true }),

  // ── copias y carga inicial
  'copia.consultas': accion(identidad, async (d, s) => { const p = await confirmIdentity(s.actor, d); return p.ok ? ok({ pass: downloadPass(s.user.id, 'consultas') }) : p; }, { duena: true }),
  'importar.foto': accion(z.object({ id: z.string().max(10), until: z.string().max(10).nullable().default(null) }), (d, s) => importPhoto(s.actor, d.id, d.until)),
  'importar.contenido': accion(z.object({}), (_, s) => importDocuments(s.actor)),
} as const;

/**
 * Mientras la base está vacía, el sitio muestra el contenido del repositorio. Un solo documento suelto (un trabajo,
 * un ajuste) alcanzaba para que dejara de hacerlo, quedara en blanco y ya no se pudiera hacer la carga inicial.
 */
async function conCarga<R>(hacer: () => Promise<Result<R>>): Promise<Result<R>> {
  return (await hasDocuments()) ? hacer() : fail('sin_carga', 'Primero hacé la carga inicial: pasa al panel las fotos y los textos que ya están preparados.');
}

async function conAgenda<R>(hacer: () => Promise<Result<R>>): Promise<Result<R>> {
  return (await getSite()).settings.modulos.agenda ? hacer() : fail('apagada', 'La agenda está apagada. Se prende en Ajustes.');
}

export type Acciones = typeof ACCIONES;
export type NombreDeAccion = keyof Acciones;
export type DatosDe<K extends NombreDeAccion> = z.input<Acciones[K]['schema']>;
export type RespuestaDe<K extends NombreDeAccion> = Awaited<ReturnType<Acciones[K]['run']>>;
