// La carga inicial como se hace en el sitio publicado: ninguna foto tiene permiso y ninguna se muestra.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ revalidateTag: () => {}, unstable_cache: (f: () => unknown) => f }));
vi.mock('next/headers', () => ({ draftMode: async () => ({ isEnabled: false }), cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
const carpeta = mkdtempSync(join(tmpdir(), 'jenny-fotos-'));
process.env.UPLOADS_DIR = carpeta;
afterAll(() => rmSync(carpeta, { recursive: true, force: true }));

const { seedUuid } = await import('@/content/identidad');
const { getDb } = await import('@/db/client');
const { adminUsers, photos } = await import('@/db/schema');
const D = await import('@/server/documentos');
const F = await import('@/server/fotos/gestion');
const { getSite, mediaUrl } = await import('@/server/sitio');
const { importDocuments, importPhoto, importState } = await import('@/server/importar');
const media = await import('@/app/media/[...archivo]/route');

const bien = <T>(r: { ok: true; data: T } | { ok: false; message: string }): T => { if (!r.ok) throw new Error(r.message); return r.data; };
let actor: { userId: string; name: string };
beforeAll(async () => {
  const [u] = await getDb().insert(adminUsers).values({ email: 'jenny@example.com', name: 'Jenny Ficticia' }).returning();
  actor = { userId: u!.id, name: u!.name };
});
const foto = async (id: string) => (await getDb().select().from(photos).where(eq(photos.id, seedUuid(id))))[0]!;
const abre = async (id: string) => {
  const url = mediaUrl((await foto(id)).views[0]!.files[0]!.webp);
  return (await media.GET(new Request(`http://localhost:3400${url}`), { params: Promise.resolve({ archivo: url.replace('/media/', '').split('/') }) })).status;
};

it('pasa todo al panel, y en el sitio no se ve ninguna foto', async () => {
  const { photos: todas } = await importState();
  for (const f of todas) bien(await importPhoto(actor, f.id, null));
  expect(await foto('f03')).toMatchObject({ subjectPermission: 'pendiente', authorPermission: 'pendiente', provisionalUntil: null, permissionNote: null });
  const r = bien(await importDocuments(actor));
  expect(r.drafts).toHaveLength(7);
  for (const d of r.drafts) { expect(d.key).toMatch(/^proyecto\//); expect(d.missing).toContain('le falta el permiso de quien aparece'); }
  const s = await getSite();
  expect([s.source, s.preview, s.projects.length]).toEqual(['base', false, 0]);
  expect(JSON.stringify(s)).not.toMatch(/\/media\/|\/fotos\//);
  expect(s.pages.inicio.fields.titulo).toContain('Buenos Aires');
  expect(s.services.map((x) => x.key)).toEqual(['maquillaje', 'peinado', 'cejas']);
  expect(s.settings.contacto).toMatchObject({ whatsapp: '5491154761017', email: 'jennrojas.makeup@gmail.com', instagram: 'jennyrojas.makeup' });
  for (const f of todas) expect(await abre(f.id), f.id).toBe(404);
}, 60_000);

it('cuando llegan los dos permisos de una, su trabajo se publica y es el único que se ve', async () => {
  const doc = (await D.getDocument('proyecto', 'sombra-lila-metalizada'))!;
  expect(await D.publishDocuments(actor, [doc.id])).toMatchObject({ ok: false, code: 'incompleto' });
  // Con uno solo no alcanza.
  bien(await F.updatePhotos(actor, [seedUuid('f03')], { subjectPermission: 'autorizada', permissionNote: 'Ejemplo ficticio: por escrito, el 27/12' }));
  expect(await D.publishDocuments(actor, [doc.id])).toMatchObject({ ok: false, code: 'incompleto' });
  bien(await F.updatePhotos(actor, [seedUuid('f03')], { authorPermission: 'autorizada' }));
  bien(await D.publishDocuments(actor, [doc.id]));
  expect((await getSite()).projects.map((p) => p.key)).toEqual(['sombra-lila-metalizada']);
  expect([await abre('f03'), await abre('f05')]).toEqual([200, 404]);
});
