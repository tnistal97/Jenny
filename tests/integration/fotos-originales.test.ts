// La carga inicial como se hace en el sitio publicado: las fotos que ya se veían en la primera versión siguen, por la decisión anotada
// en el catálogo. No es un permiso: el panel lo dice, y un «no» o retirarla le ganan siempre.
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
const { seedPhotos } = await import('@/content/semilla');
const { getDb } = await import('@/db/client');
const { adminUsers, photos } = await import('@/db/schema');
const F = await import('@/server/fotos/gestion');
const { estadoDeFoto } = await import('@/lib/panel/fotos');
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

it('pasa todo al panel y el sitio queda como la primera versión, con sus fotos', async () => {
  const { photos: todas } = await importState();
  expect(todas.map((f) => f.id).sort()).toEqual(['f01', 'f02', 'f03', 'f04', 'f05', 'f06', 'f07', 'f10']);
  for (const f of todas) bien(await importPhoto(actor, f.id, null));
  expect(await foto('f03')).toMatchObject({ subjectPermission: 'pendiente', authorPermission: 'pendiente', provisionalUntil: null, permissionNote: null, ownerDecision: expect.stringContaining('sigue pendiente') });
  // El encuadre que se aprobó es el mismo antes y después de pasar al panel.
  for (const f of seedPhotos()) expect(await foto(f.id), f.id).toMatchObject({ focalX: f.focal.x, focalY: f.focal.y });
  expect(bien(await importDocuments(actor)).drafts).toEqual([]);
  const s = await getSite();
  expect([s.source, s.preview, s.projects.length]).toEqual(['base', false, 7]);
  expect(s.pages.inicio.photos.portada?.photo).toMatchObject({ id: seedUuid('f01') });
  expect(s.pages.inicio.photos.portada?.photo.provisional).toBeUndefined();
  expect(s.services.map((x) => x.key)).toEqual(['maquillaje', 'peinado', 'cejas', 'eventos', 'producciones', 'contenido']);
  expect(s.settings.contacto).toMatchObject({ whatsapp: '5491154761017', email: 'jennrojas.makeup@gmail.com', instagram: 'jennyrojas.makeup' });
  for (const f of todas) expect(await abre(f.id), f.id).toBe(200);
}, 60_000);

it('el panel no la confunde con un permiso, y un «no» la saca del sitio en el acto', async () => {
  const una = async () => (await F.listPhotos()).find((f) => f.id === seedUuid('f05'))!;
  expect(estadoDeFoto(await una())).toBe('Se ve por decisión del sitio: falta el permiso escrito');
  bien(await F.updatePhotos(actor, [seedUuid('f05')], { subjectPermission: 'rechazada' }));
  expect(await abre('f05')).toBe(404);
  expect((await getSite()).projects.map((p) => p.key)).not.toContain('labio-cacao-de-noche');
  // Volver a «pendiente» no la revive.
  bien(await F.updatePhotos(actor, [seedUuid('f05')], { subjectPermission: 'pendiente' }));
  expect(await abre('f05')).toBe(404);
  bien(await F.updatePhotos(actor, [seedUuid('f06')], { showsMinor: true }));
  expect(await abre('f06')).toBe(404);
});

it('retirada y vuelta a usar, ya no la cubre la decisión: hacen falta los permisos', async () => {
  bien(await F.retirePhoto(actor, seedUuid('f07'), 'Lo pidió'));
  bien(await F.restorePhoto(actor, seedUuid('f07')));
  expect(await foto('f07')).toMatchObject({ retiredAt: null, ownerDecision: null });
  expect((await getSite()).projects.map((p) => p.key)).not.toContain('rubor-alto-y-linea-corta');
});
