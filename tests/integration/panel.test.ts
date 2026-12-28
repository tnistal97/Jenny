// Lo que el panel encontró al usarse de verdad: acciones que dejaban el sitio en un estado malo.
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ revalidateTag: () => {}, unstable_cache: (f: () => unknown) => f }));
vi.mock('next/headers', () => ({ draftMode: async () => ({ isEnabled: false }), cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));

const { getDb } = await import('@/db/client');
const { adminUsers } = await import('@/db/schema');
const { ACCIONES } = await import('@/server/panel/acciones');
const { getSite } = await import('@/server/sitio');
const { importState } = await import('@/server/importar');

type Sesion = Parameters<(typeof ACCIONES)['documento.crear']['run']>[1];
let sesion: Sesion;
beforeAll(async () => {
  const [u] = await getDb().insert(adminUsers).values({ email: 'jenny@example.com', name: 'Jenny Ficticia' }).returning();
  sesion = { id: 's', user: { id: u!.id, name: u!.name, email: u!.email, role: 'duena', secondFactor: true }, actor: { userId: u!.id, name: u!.name }, createdAt: new Date(), expiresAt: new Date() };
});

describe('antes de la carga inicial', () => {
  it('crear un trabajo o guardar un ajuste no deja el sitio en blanco ni impide la carga', async () => {
    expect(await ACCIONES['documento.crear'].run({ kind: 'proyecto', key: 'trabajo', draft: {} }, sesion)).toMatchObject({ ok: false, code: 'sin_carga' });
    expect(await ACCIONES['ajustes.guardar'].run({ key: 'contacto', values: { instagram: 'jennyrojas.makeup' } }, sesion)).toMatchObject({ ok: false, code: 'sin_carga' });
    expect((await getSite()).source).toBe('semilla');
    expect((await importState()).done).toBe(false);
  });
});

describe('permisos', () => {
  it('borrar la nota de una foto que se ve por un plazo avisa qué falta, en lugar de fallar', async () => {
    const { photos } = await import('@/db/schema');
    const { updatePhotos } = await import('@/server/fotos/gestion');
    const { addDays, today } = await import('@/lib/fechas');
    const [f] = await getDb().insert(photos).values({ alt: 'Una prueba', provisionalUntil: addDays(today(), 10), permissionNote: 'Ya estaba publicada' }).returning();
    expect(await updatePhotos(sesion.actor, [f!.id], { permissionNote: '' })).toMatchObject({ ok: false, code: 'validacion', fields: { permissionNote: expect.any(String) } });
  });
});

describe('publicar una página fija', () => {
  it('no deja sin título a una página del sitio', async () => {
    const D = await import('@/server/documentos');
    const d = await D.createDocument(sesion.actor, 'pagina', { key: 'contacto', draft: { fields: { titulo: '' } } });
    if (!d.ok) throw new Error(d.message);
    expect(await D.publishDocuments(sesion.actor, [d.data.id])).toMatchObject({ ok: false, code: 'incompleto', message: 'Falta «Título».' });
    expect(await ACCIONES['documento.guardar'].run({ id: d.data.id, kind: 'pagina', draft: { fields: { titulo: '' } } }, sesion)).toMatchObject({ ok: true, data: { missing: ['Falta «Título».'] } });
    expect(await D.saveDraft(sesion.actor, d.data.id, 'pagina', { fields: { titulo: 'Escribime' } })).toMatchObject({ ok: true });
    expect(await D.publishDocuments(sesion.actor, [d.data.id])).toMatchObject({ ok: true });
  });
});

describe('borrar los datos de una persona', () => {
  it('también los saca de la agenda: el trabajo confirmado lleva su nombre', async () => {
    const { createManualInquiry, erasePerson } = await import('@/server/consultas');
    const { getBooking, saveBooking } = await import('@/server/agenda');
    const c = await createManualInquiry(sesion.actor, { contactName: 'Lucía Ficticia', contactPhone: '11 2233 4455' });
    if (!c.ok) throw new Error(c.message);
    const t = await saveBooking(sesion.actor, null, { title: 'Lucía Ficticia · Editorial', status: 'confirmada', date: '2027-03-10', from: '09:00', to: '12:00', location: 'Su casa', notes: 'Timbre 4', inquiryId: c.data.id });
    if (!t.ok) throw new Error(t.message);
    expect(await erasePerson(sesion.actor, c.data.id)).toMatchObject({ ok: true, data: { erased: 1 } });
    expect(await getBooking(t.data.id)).toMatchObject({ title: 'Trabajo sin datos', location: null, notes: null, status: 'confirmada' });
  });
});
