import { beforeEach, describe, expect, it, vi } from 'vitest';
import respaldo from '@contenido/fotos/respaldo.json';
import { seedSite } from '@/content/semilla';
import { fotosViejas } from '@/lib/redirecciones';

const getSite = vi.fn();
vi.mock('@/server/sitio', () => ({ getSite: () => getSite() }));
const pedir = async (ruta: string) => {
  const { GET } = await import('@/app/images/[...ruta]/route');
  return GET(new Request(`http://localhost${ruta}`), { params: Promise.resolve({ ruta: ruta.split('/').slice(2) }) });
};

describe('direcciones del sitio anterior', () => {
  beforeEach(() => { getSite.mockResolvedValue(seedSite()); });

  it('cada imagen vieja lleva a una página que existe, en un solo salto', async () => {
    const paginas = new Set(['/portfolio/', ...seedSite().projects.map((p) => p.path)]);
    for (const ruta of Object.keys(fotosViejas)) {
      const r = await pedir(ruta);
      expect([307, 308], ruta).toContain(r.status);
      expect(paginas.has(r.headers.get('location')!), ruta).toBe(true);
    }
    expect((await pedir('/images/portfolio/featured/sofi-fernandez.jpg')).headers.get('location')).toMatch(/\/portfolio\/sombra-lila-metalizada\/$/);
  });
  it('si el trabajo todavía no tiene permiso, lleva al portfolio y no a una página que no existe', async () => {
    getSite.mockResolvedValue({ ...seedSite(), projects: [] });
    const r = await pedir('/images/portfolio/featured/sofi-fernandez.jpg');
    expect(r.status).toBe(307);
    expect(r.headers.get('location')).toMatch(/\/portfolio\/$/);
  });
  it('la foto en ropa interior no lleva a ningún lado; el resto, sí', async () => {
    expect(Object.keys(fotosViejas)).toHaveLength(respaldo.reduce((n, f) => n + f.rutas_anteriores.length, 0) - 2);
    for (const ruta of ['/images/portfolio/editorial/editorial-glow.jpg', '/images/portfolio/caro-calvagni/caro-3.jpg', '/images/otra.jpg']) expect((await pedir(ruta)).status, ruta).toBe(404);
  });
});

describe('las anclas del portfolio anterior', () => {
  it('llevan a su trabajo, y el código no nombra a quien posó', async () => {
    const { trabajoDeAncla } = await import('@/lib/anclas');
    expect(trabajoDeAncla('#proj-pr-soft-glam')).toBe('labio-coral-a-pincel');
    expect(['', '#proj-', '#proj-otra-cosa', '#ojos'].map(trabajoDeAncla)).toEqual([undefined, undefined, undefined, undefined]);
  });
});
