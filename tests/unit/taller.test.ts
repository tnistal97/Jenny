// El proceso aparte que prepara las fotos en el servidor, compilado igual que en el paquete.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Result } from '@/domain/resultado';
import { buildMaster, type Master, type RenderedView, renderShare, renderThumbnail, renderView } from '@/server/fotos/procesar';
import { correrAparte } from '@/server/fotos/taller';

// Cada prueba abre procesos: en Windows, con la máquina ocupada, uno solo puede tardar varios segundos.
vi.setConfig({ testTimeout: 60_000 });

const raiz = resolve(import.meta.dirname, '../..');
// Adentro del repositorio: encuentra a sharp subiendo por las carpetas, como en el paquete.
const carpeta = mkdtempSync(join(raiz, 'node_modules', '.taller-'));
const trabajador = join(carpeta, 'procesar-foto.mjs');
let foto: Buffer;

beforeAll(async () => {
  await build({ entryPoints: [join(raiz, 'scripts/procesar-foto.ts')], outfile: trabajador, absWorkingDir: raiz, bundle: true, platform: 'node', format: 'esm', target: 'node22', logLevel: 'error', conditions: ['react-server'], external: ['sharp'] });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="100%" height="50%" fill="#c0392b"/><rect y="50%" width="100%" height="50%" fill="#2c3e9b"/></svg>';
  foto = await sharp(Buffer.from(svg)).jpeg().withMetadata({ orientation: 6 }).toBuffer();
}, 60_000);
afterAll(() => rmSync(carpeta, { recursive: true, force: true }));

describe('el proceso que prepara las fotos', () => {
  it('entrega lo mismo que prepararlas acá: base, vista, recorte, compartir y miniatura', async () => {
    const [afuera, aca] = [await correrAparte<Result<Master>>(trabajador, { tarea: 'base' }, foto), await buildMaster(foto)];
    expect(afuera).toEqual(aca);
    if (!aca.ok) throw new Error('la foto de prueba no sirvió');
    expect([aca.data.width, aca.data.height]).toEqual([1200, 900]);
    const base = aca.data.data;
    for (const crop of [null, { x: 0.1, y: 0, width: 0.8, height: 0.6 }]) {
      const vista = await correrAparte<RenderedView>(trabajador, { tarea: 'vista', crop }, base);
      expect(vista).toEqual(await renderView(base, crop));
      expect(vista.files.length).toBeGreaterThan(1);
      expect(vista.files.every((f) => Buffer.isBuffer(f.avif) && f.avif.length > 0 && f.webp.length > 0)).toBe(true);
    }
    const focal = { x: 40, y: 30 };
    expect((await correrAparte<Buffer>(trabajador, { tarea: 'compartir', focal, dentro: null }, base)).equals(await renderShare(base, focal))).toBe(true);
    expect((await correrAparte<Buffer>(trabajador, { tarea: 'miniatura' }, base)).equals(await renderThumbnail(base))).toBe(true);
  });

  it('explica por qué no sirve un archivo que no es una foto', async () => {
    expect(await correrAparte<Result<Master>>(trabajador, { tarea: 'base' }, Buffer.from('esto no es una foto'))).toMatchObject({ ok: false, code: 'tipo' });
  });

  it('corta el que no termina y avisa del que se cae, sin quedarse esperando', async () => {
    const colgado = join(carpeta, 'colgado.mjs'), caido = join(carpeta, 'caido.mjs');
    writeFileSync(colgado, 'setInterval(() => {}, 1000);');
    writeFileSync(caido, "throw new Error('se cayó a propósito');");
    await expect(correrAparte(colgado, { tarea: 'miniatura' }, foto, 500)).rejects.toThrow(/no terminó/);
    await expect(correrAparte(caido, { tarea: 'miniatura' }, foto)).rejects.toThrow(/terminó con 1.*se cayó a propósito/s);
  });

  it('no recibe la base ni ninguna clave', async () => {
    const espia = join(carpeta, 'espia.mjs');
    writeFileSync(espia, "import { serialize } from 'node:v8'; process.stdin.resume(); process.stdin.on('end', () => process.stdout.write(serialize(Object.keys(process.env))));");
    process.env.APP_SECRET_DE_PRUEBA = 'no tiene que llegar';
    const llegan = await correrAparte<string[]>(espia, { tarea: 'miniatura' }, foto);
    delete process.env.APP_SECRET_DE_PRUEBA;
    expect(llegan.filter((c) => /DATABASE|SECRET|KEY|TOKEN|PASSWORD|VAPID/i.test(c))).toEqual([]);
  });
});

describe('el turno', () => {
  it('prepara de a una, y una que falla no frena a la siguiente', async () => {
    const { buildMaster: base, renderThumbnail: mini } = await import('@/server/fotos/taller');
    const [mala, buena] = await Promise.allSettled([mini(Buffer.from('nada')), base(foto)]);
    expect(mala.status).toBe('rejected');
    expect(buena).toMatchObject({ status: 'fulfilled', value: { ok: true } });
  });
});
