// Contenido y fotos contra la base: borradores, publicación, permisos, retiro y carga inicial.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { desc, eq, sql } from 'drizzle-orm';

const avisos = vi.hoisted(() => ({ purgas: [] as Array<[string, unknown]> }));
vi.mock('next/cache', () => ({ revalidateTag: (tag: string, perfil: unknown) => { avisos.purgas.push([tag, perfil]); }, unstable_cache: (f: () => unknown) => f }));
vi.mock('next/headers', () => ({ draftMode: async () => ({ isEnabled: false }), cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
// La regla general, sin la decisión de seguir mostrando lo que ya se veía (esa se prueba en fotos-originales.test.ts). Una de las fotos nunca se publicó.
vi.mock('@/content/semilla', async (original) => { const m = await original<typeof import('@/content/semilla')>(); return { ...m, seedPermission: (id: string) => ({ ...m.seedPermission(id), decision: null, ...(id === 'f06' ? { antes: false } : {}) }) }; });

const carpeta = mkdtempSync(join(tmpdir(), 'jenny-fotos-'));
process.env.UPLOADS_DIR = carpeta;
afterAll(() => rmSync(carpeta, { recursive: true, force: true }));

const { seedUuid } = await import('@/content/identidad');
const { getDb } = await import('@/db/client');
const { adminUsers, auditLog, documents, photos } = await import('@/db/schema');
const D = await import('@/server/documentos');
const F = await import('@/server/fotos/gestion');
const { fileStore } = await import('@/server/fotos/almacen');
const { getSite } = await import('@/server/sitio');
const { importDocuments, importPhoto, importState } = await import('@/server/importar');
const { saveSettings } = await import('@/server/ajustes');
const { exportContent } = await import('@/server/respaldo');
const { addDays, today } = await import('@/lib/fechas');

let actor: { userId: string; name: string };
beforeAll(async () => { const [u] = await getDb().insert(adminUsers).values({ email: 'jenny@example.com', name: 'Jenny Ficticia' }).returning(); actor = { userId: u!.id, name: u!.name }; });
const bien = <T>(r: { ok: true; data: T } | { ok: false; message: string }): T => { if (!r.ok) throw new Error(r.message); return r.data; };
const jpeg = (color: string, ancho = 900, alto = 1200) => sharp({ create: { width: ancho, height: alto, channels: 3, background: color } }).jpeg().toBuffer();
async function subir(color: string) {
  const datos = await jpeg(color);
  const id = crypto.randomUUID();
  const mitad = Math.ceil(datos.length / 2);
  bien(await F.storePart(id, 0, datos.subarray(0, mitad)));
  bien(await F.storePart(id, 1, datos.subarray(mitad)));
  return bien(await F.finishUpload(actor, id, 2));
}
const trabajo = (photoId: string, extra: object = {}) => ({ title: 'Prueba', traits: ['ojos'], crafts: ['makeup'], photos: [{ photoId }], ...extra });

describe('sin base cargada', () => {
  it('el sitio muestra la semilla hasta que se hace la carga inicial', async () => {
    const s = await getSite();
    expect(s.source).toBe('semilla');
    expect(s.projects.length).toBe(7);
    expect(s.preview).toBe(true);
  });
});

describe('fotos', () => {
  it('se sube en partes, se reconoce repetida y no deja restos', async () => {
    const a = await subir('#a06050');
    expect(a).toMatchObject({ repeated: false });
    expect(a.notice).toContain('900 píxeles');
    expect(await subir('#a06050')).toMatchObject({ id: a.id, repeated: true });
    expect(await fileStore().list('privadas/partes')).toEqual([]);
    const id = crypto.randomUUID();
    await F.storePart(id, 0, await jpeg('#111111'));
    expect(await F.finishUpload(actor, id, 2)).toMatchObject({ ok: false, code: 'incompleta' });
    expect(await F.storePart('../../x', 0, new Uint8Array(4))).toMatchObject({ ok: false });
    expect(await F.storePart(id, 9, new Uint8Array(4))).toMatchObject({ ok: false });
  });
  it('no se puede publicar un trabajo hasta que la foto tiene descripción y los dos permisos', async () => {
    const f = await subir('#806050');
    const doc = bien(await D.createDocument(actor, 'proyecto', { key: 'Lila de prueba', draft: trabajo(f.id) }));
    expect(doc.key).toBe('lila-de-prueba');
    const publicar = () => D.publishDocuments(actor, [doc.id]);
    expect(await publicar()).toMatchObject({ ok: false, code: 'incompleto', message: 'A la foto 1 le falta terminar de cargarse, y una descripción para quien no puede verla, y el permiso de quien aparece, y el permiso de quien la sacó.' });
    bien(await F.renderPhotoView(actor, f.id, {}));
    bien(await F.updatePhotos(actor, [f.id], { alt: 'Una prueba' }));
    expect(await F.updatePhotos(actor, [f.id], { subjectPermission: 'autorizada' })).toMatchObject({ ok: false, fields: { permissionNote: expect.any(String) } });
    bien(await F.updatePhotos(actor, [f.id], { subjectPermission: 'autorizada', permissionNote: 'Por WhatsApp, el 27/12' }));
    expect(await publicar()).toMatchObject({ ok: false, message: 'A la foto 1 le falta el permiso de quien la sacó.' });
    bien(await F.updatePhotos(actor, [f.id], { authorPermission: 'propia' }));
    bien(await publicar());
    const [p] = (await getSite()).projects;
    expect(p).toMatchObject({ key: 'lila-de-prueba', crafts: ['makeup'] });
    expect(p!.cover.photo.views.completa!.alt).toBe('Una prueba');
    // Aunque el código se salteara el control, la base no lo deja.
    const g = await subir('#706050');
    await expect(getDb().update(documents).set({ published: trabajo(g.id) }).where(eq(documents.id, doc.id))).rejects.toThrow();
  });
  it('retirar una foto la saca del sitio, borra sus archivos y deja su trabajo escondido', async () => {
    const f = await subir('#605040');
    bien(await F.renderPhotoView(actor, f.id, {}));
    bien(await F.updatePhotos(actor, [f.id], { alt: 'Otra prueba', subjectPermission: 'no_aparece', authorPermission: 'propia' }));
    const doc = bien(await D.createDocument(actor, 'proyecto', { key: 'para-retirar', draft: trabajo(f.id) }));
    bien(await D.publishDocuments(actor, [doc.id]));
    expect((await getSite()).projects.map((p) => p.key)).toContain('para-retirar');
    const archivo = (await F.getPhoto(f.id))!.views[0]!.src.replace('/media/', 'publicas/');
    expect(await F.photoOfFile(archivo)).toEqual({ id: f.id, showable: true });
    avisos.purgas.length = 0;
    const r = bien(await F.retirePhoto(actor, f.id, 'Lo pidió la persona'));
    expect(r.documents).toEqual(['para-retirar']);
    expect(r.urls.length).toBeGreaterThan(2);
    expect(avisos.purgas).toEqual([['sitio', { expire: 0 }]]);
    expect((await getSite()).projects.map((p) => p.key)).not.toContain('para-retirar');
    expect(await fileStore().read(archivo)).toBeNull();
    expect(await F.photoOfFile(archivo)).toBeNull();
    expect(await F.renderPhotoView(actor, f.id, {})).toMatchObject({ ok: false, code: 'retirada' });
    expect(await F.deletePhoto(actor, f.id)).toMatchObject({ ok: false, code: 'en_uso' });
    bien(await F.restorePhoto(actor, f.id));
    bien(await F.renderPhotoView(actor, f.id, {}));
    expect((await getSite()).projects.map((p) => p.key)).toContain('para-retirar');
  });
  it('un «no» registrado la esconde enseguida; con una persona menor no hay plazo provisorio', async () => {
    const f = await subir('#504030');
    expect(await F.updatePhotos(actor, [f.id], { showsMinor: true, provisionalUntil: '2099-01-01', permissionNote: 'x' })).toMatchObject({ ok: false });
    bien(await F.renderPhotoView(actor, f.id, {}));
    bien(await F.updatePhotos(actor, [f.id], { alt: 'x', provisionalUntil: addDays(today(), 30), permissionNote: 'Estaba en la web anterior' }));
    expect((await F.getPhoto(f.id))!.blockers).toEqual([]);
    avisos.purgas.length = 0;
    bien(await F.updatePhotos(actor, [f.id], { subjectPermission: 'rechazada' }));
    // Sale de las páginas en el momento: la próxima visita ya no la ve.
    expect(avisos.purgas).toEqual([['sitio', { expire: 0 }]]);
    expect((await F.getPhoto(f.id))!.blockers).toEqual(['rechazada']);
  });
  it('un acercamiento se suma y se quita sin tocar la foto entera', async () => {
    const f = await subir('#403020');
    bien(await F.renderPhotoView(actor, f.id, {}));
    expect(bien(await F.renderPhotoView(actor, f.id, { id: 'detalle-ojos', name: 'Ojos', alt: 'Ojos de cerca', crop: { x: 0.2, y: 0.2, width: 0.5, height: 0.3 } })).views).toEqual(['completa', 'detalle-ojos']);
    const v = (await F.getPhoto(f.id))!.views.find((x) => x.id === 'detalle-ojos')!;
    expect([v.width, v.height]).toEqual([450, 360]);
    expect(await F.renderPhotoView(actor, f.id, { id: 'completa', crop: { x: 0, y: 0, width: 1, height: 1 } })).toMatchObject({ ok: false });
    bien(await F.removeView(actor, f.id, 'detalle-ojos'));
    expect((await F.getPhoto(f.id))!.views.map((x) => x.id)).toEqual(['completa']);
    bien(await F.deletePhoto(actor, f.id));
    expect((await fileStore().list('publicas')).filter((x) => x.includes('detalle'))).toEqual([]);
  });
});

describe('documentos', () => {
  it('guardar no publica; dos ediciones a la vez no se pisan; se puede volver atrás', async () => {
    const doc = bien(await D.createDocument(actor, 'pregunta', { key: 'primera', draft: { question: '¿Uno?', answer: 'Sí.' } }));
    expect((await getSite()).faqs).toHaveLength(0);
    bien(await D.publishDocuments(actor, [doc.id]));
    const v1 = (await D.getDocument('pregunta', 'primera'))!;
    bien(await D.saveDraft(actor, doc.id, 'pregunta', { question: '¿Dos?', answer: 'Sí.' }, v1.revision));
    expect(await D.saveDraft(actor, doc.id, 'pregunta', { question: '¿Tres?', answer: 'Sí.' }, v1.revision)).toMatchObject({ ok: false, code: 'conflicto' });
    expect((await getSite()).faqs[0]!.question).toBe('¿Uno?');
    bien(await D.publishDocuments(actor, [doc.id]));
    expect((await getSite()).faqs[0]!.question).toBe('¿Dos?');
    const versiones = await D.listVersions(doc.id);
    expect(versiones.map((v) => v.current)).toEqual([true, false]);
    bien(await D.restoreVersion(actor, doc.id, versiones[1]!.id));
    expect((await D.getDocument('pregunta', 'primera'))!.draft.question).toBe('¿Uno?');
    expect((await getSite()).faqs[0]!.question).toBe('¿Dos?');
    bien(await D.setArchived(actor, doc.id, true));
    expect((await getSite()).faqs).toHaveLength(0);
    bien(await D.setArchived(actor, doc.id, false));
    expect((await D.getDocument('pregunta', 'primera'))!.published).toBeNull();
  });
  it('publicar varios es todo o nada', async () => {
    const a = bien(await D.createDocument(actor, 'pregunta', { key: 'completa', draft: { question: '¿A?', answer: 'A.' } }));
    const b = bien(await D.createDocument(actor, 'pregunta', { key: 'incompleta', draft: { question: '¿B?' } }));
    expect(await D.publishDocuments(actor, [a.id, b.id])).toMatchObject({ ok: false, fields: { [b.id]: 'Falta la respuesta.' } });
    expect((await D.getDocument('pregunta', 'completa'))!.published).toBeNull();
  });
  it('un testimonio sin constancia no se publica, ni por la base', async () => {
    const t = bien(await D.createDocument(actor, 'testimonio', { key: 'uno', draft: { author: 'Alguien', text: 'Muy lindo' } }));
    expect(await D.publishDocuments(actor, [t.id])).toMatchObject({ ok: false });
    await expect(getDb().execute(sql`update documents set published = draft, published_at = now() where id = ${t.id}`)).rejects.toThrow();
  });
  it('un ajuste se aplica al guardarlo y rechaza un número de relleno', async () => {
    expect(await saveSettings(actor, 'contacto', { whatsapp: '5491100000000' })).toMatchObject({ ok: false });
    bien(await saveSettings(actor, 'contacto', { whatsapp: '11 2345 6789'.replace('11', '54 9 11'), instagram: '@jennyrojas.makeup' }));
    expect((await getSite()).settings.contacto).toMatchObject({ whatsapp: '5491123456789', instagram: 'jennyrojas.makeup' });
  });
  it('del contacto y la medición queda registrado antes y después; de lo demás, solo cuál se guardó', async () => {
    const ultimo = async () => (await getDb().select().from(auditLog).where(eq(auditLog.action, 'ajuste.guardar')).orderBy(desc(auditLog.createdAt)).limit(1))[0]!;
    const contacto = (await getSite()).settings.contacto;
    bien(await saveSettings(actor, 'contacto', { ...contacto, whatsapp: '5491198765432' }));
    expect(await ultimo()).toMatchObject({ actorId: actor.userId, detail: { key: 'contacto', cambios: { whatsapp: { antes: '5491123456789', despues: '5491198765432' } } } });
    bien(await saveSettings(actor, 'contacto', contacto));
    bien(await saveSettings(actor, 'contacto', contacto));
    expect((await ultimo()).detail).toEqual({ key: 'contacto' });
    bien(await saveSettings(actor, 'zona', { city: 'Ciudad de prueba', address: 'Calle Ficticia 123' }));
    expect((await ultimo()).detail).toEqual({ key: 'zona' });
  });
});

describe('carga inicial', () => {
  it('no pisa una base que ya tiene contenido, y en una vacía pasa todo una sola vez', async () => {
    const hasta = addDays(today(), 30);
    expect((await importPhoto(actor, 'f03', addDays(today(), 31))).ok).toBe(false);
    const antes = await importState();
    expect(antes.done).toBe(true);
    for (const f of antes.photos) bien(await importPhoto(actor, f.id, hasta));
    expect(await importDocuments(actor)).toMatchObject({ ok: false, code: 'hecha' });
    await getDb().delete(documents);
    const r = bien(await importDocuments(actor));
    // Una que nunca se mostró en el sitio anterior: su trabajo espera los permisos.
    expect(r.drafts).toEqual([{ key: 'proyecto/labio-coral-a-pincel', missing: 'A la foto 1 le falta el permiso de quien aparece, y el permiso de quien la sacó.' }]);
    const s = await getSite();
    expect(s.source).toBe('base');
    expect(s.projects).toHaveLength(6);
    expect(s.projects[0]!.cover.photo.views.completa!.files[0]!.webp).toMatch(/^\/media\//);
    // La portada elegida se muestra por un plazo: hasta tener los dos permisos no va al lado del nombre.
    expect(s.pages.inicio.photos.portada).toBeNull();
    expect(s.pages.inicio.fields.titulo).toBe('Makeup, Hair');
    const portada = async () => { const d = (await D.getDocument('pagina', 'inicio'))!; return { id: d.id, draft: d.draft, estado: [d.draft.photos.portada?.photoId, d.published?.photos.portada?.photoId, d.pendingChanges] }; };
    const inicio = await portada();
    expect(inicio.estado).toEqual([seedUuid('f01'), seedUuid('f01'), false]);
    // Con una que no se puede mostrar, la página sale con sus textos y sin ella. El borrador la conserva para cuando llegue el permiso.
    bien(await D.saveDraft(actor, inicio.id, 'pagina', { ...inicio.draft, photos: { ...inicio.draft.photos, portada: { photoId: seedUuid('f06'), view: 'completa' } } }));
    bien(await D.publishDocuments(actor, [inicio.id]));
    expect((await portada()).estado).toEqual([seedUuid('f06'), undefined, false]);
    // Esperar un permiso no es un cambio sin publicar. Cuando el permiso llega, sí: el panel ofrece publicarla.
    const permiso = (valor: 'autorizada' | 'pendiente', permissionNote: string) => F.updatePhotos(actor, [seedUuid('f06')], { subjectPermission: valor, authorPermission: valor, permissionNote });
    bien(await permiso('autorizada', 'Las dos personas, por escrito'));
    expect((await D.getDocument('pagina', 'inicio'))!.pendingChanges).toBe(true);
    bien(await permiso('pendiente', ''));
    // Las notas esperan que Jenny las lea.
    expect(s.projects.every((p) => p.notes.length === 0 && !p.indexable)).toBe(true);
    expect(s.pages.privacidad.fields.texto).toContain('puede pedir en cualquier momento que se retire');
    expect(s.categories.map((c) => c.key)).toEqual(['beauty', 'editorial', 'social', 'hair', 'brows']);
    expect(s.services.map((x) => x.path)).toEqual(['/maquillaje/', null, null, null, null, null]);
    expect((await importPhoto(actor, 'f03', '2020-01-01')).ok).toBe(false);
    // Cambiar una dirección no rompe a quien la nombra: los trabajos parecidos lo siguen encontrando.
    const cejas = (await D.getDocument('proyecto', 'cejas-hacia-arriba'))!;
    const nombran = async (clave: string) => (await D.listDocuments('proyecto')).filter((d) => d.draft.related.some((x) => x.key === clave)).length;
    const cuantos = await nombran('cejas-hacia-arriba');
    expect(cuantos).toBeGreaterThan(1);
    bien(await D.renameKey(actor, cejas.id, 'Cejas peinadas'));
    expect(await nombran('cejas-hacia-arriba')).toBe(0);
    expect(await nombran('cejas-peinadas')).toBe(cuantos);
    expect((await D.listDocuments('pagina')).every((d) => !d.pendingChanges)).toBe(true);
    // Mover la cara rehace la imagen para compartir, con otra dirección, y borra la anterior.
    const compartir = async () => (await getDb().select().from(photos).where(eq(photos.id, seedUuid('f03'))))[0]!.shareFile!;
    const vieja = await compartir();
    bien(await F.updatePhotos(actor, [seedUuid('f03')], { focalX: 40, focalY: 30 }));
    expect(await compartir()).not.toBe(vieja);
    expect((await fileStore().read(await compartir()))!.byteLength).toBeGreaterThan(20_000);
    expect(await fileStore().read(vieja)).toBeNull();
    // Cambiarle solo el tamaño acerca los recortes del sitio, y no hay imagen que rehacer.
    const quieta = await compartir();
    bien(await F.updatePhotos(actor, [seedUuid('f03')], { focalX: 40, focalY: 30, faceWidth: 0.25 }));
    expect(await compartir()).toBe(quieta);
    expect((await getSite()).projects.flatMap((p) => p.photos).find((p) => p.photo.id === seedUuid('f03'))!.photo.face).toEqual({ x: 0.4, y: 0.3, width: 0.25 });
    expect(await F.updatePhotos(actor, [seedUuid('f03')], { faceWidth: 3 })).toMatchObject({ ok: false });
    // Vencido el plazo, desaparecen solas.
    await getDb().update(photos).set({ provisionalUntil: addDays(today(), -1) }).where(eq(photos.provisionalUntil, hasta));
    expect((await getSite()).projects).toHaveLength(0);
    expect((await exportContent()).documentos.length).toBeGreaterThan(20);
  }, 60_000);
});

describe('copias de seguridad', () => {
  it('se restaura entera en una base vacía, y no revive una foto sin permiso', async () => {
    const { dumpAll, restoreAll, TABLAS } = await import('@/server/copias');
    const antes = JSON.parse(JSON.stringify(await dumpAll())) as Awaited<ReturnType<typeof dumpAll>>;
    expect(antes.tablas.documents.length).toBeGreaterThan(20);
    await expect(restoreAll(antes)).rejects.toThrow('no está vacía');
    await getDb().execute(sql.raw(`truncate ${TABLAS.join(', ')} restart identity cascade`));
    const cuenta = await restoreAll(antes);
    const despues = JSON.parse(JSON.stringify(await dumpAll())) as typeof antes;
    const ordenar = (d: typeof antes) => Object.fromEntries(TABLAS.map((t) => [t, d.tablas[t].map((f) => JSON.stringify(f)).sort()]));
    expect(ordenar(despues)).toEqual(ordenar(antes));
    expect(cuenta.documents).toBe(antes.tablas.documents.length);
    // Los plazos ya habían vencido en la prueba anterior: siguen vencidos.
    expect((await getSite()).projects).toHaveLength(0);
    // Y la base sigue controlando y numerando como antes.
    const doc = bien(await D.createDocument(actor, 'pregunta', { key: 'despues-de-restaurar', draft: { question: '¿Sigue?', answer: 'Sigue.' } }));
    bien(await D.publishDocuments(actor, [doc.id]));
    expect(await D.listVersions(doc.id)).toHaveLength(1);
  }, 30_000);
});
