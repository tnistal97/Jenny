// Las reglas que componen el sitio: qué palabra se agranda, qué parte de cada foto se ve y cómo se arma cada fila.
import { describe, expect, it } from 'vitest';
import { seedPhotos, seedSite } from '@/content/semilla';
import type { SitePhoto, SiteProject } from '@/domain/sitio';
import { cuantosEnGrande, enFilas, fila } from '@/lib/cartel';
import { cara, encuadre, parecido, plano, rasgo, type Ventana } from '@/lib/encuadre';
import { apilar, medir, partirTitulo } from '@/lib/letra';

const site = seedSite();
const fotos = seedPhotos();
/** Como llega una foto desde el panel: entera, sin recortes y con la cara marcada a ojo. */
const recienSubida = (f: SitePhoto): SitePhoto => ({ ...f, face: { x: f.focal.x / 100, y: f.focal.y / 100, width: 0.3 }, views: { completa: f.views.completa! } });

describe('los títulos que escribe Jenny', () => {
  it('agrandan la palabra que importa, por gramática y no por lista', () => {
    expect(partirTitulo('Maquillaje para producciones')).toEqual({ antes: 'Maquillaje para', grande: 'producciones', despues: '' });
    expect(partirTitulo('Para una producción')).toEqual({ antes: 'Para una', grande: 'producción', despues: '' });
    expect(partirTitulo('Trabajos de maquillaje')).toEqual({ antes: '', grande: 'Trabajos', despues: 'de maquillaje' });
    expect(partirTitulo('Jenny Rojas')).toEqual({ antes: '', grande: 'Jenny Rojas', despues: '' });
  });
  it('si no hay una sola palabra que valga la pena, van enteros', () => {
    for (const t of ['Consultas y producciones', 'A la misma distancia', '¿Cómo trabaja Jenny?', '', 'Maquillaje, peinado y cejas para eventos, casamientos y producciones en Buenos Aires']) expect(partirTitulo(t), t).toBeNull();
  });
  it('cualquier palabra se puede medir, también con signos que la letra no conoce', () => {
    for (const t of ['Línea', 'Ñandú', '3D', 'Ş', 'x', 'Extraordinarias']) { const m = medir(t); expect(m.k, t).toBeGreaterThan(0); expect(Number.isFinite(m.izq)).toBe(true); }
    expect(apilar(['Maquillaje y cejas', 'Jenny', 'Rojas']).proporcion).toBeGreaterThan(0);
  });
});

describe('qué parte de cada foto se ve', () => {
  const ventanas = (f: SitePhoto): Ventana[] => [...(['ojos', 'piel', 'labios'] as const).map((r) => rasgo({ notes: [], cover: { photo: f, vertical: 'completa', horizontal: 'completa' } }, r, 1.25, 230, 0.95)), cara(f), cara(f, 1.5, 900, 2.7), cara(f, 1.2, 420, 2), plano(f, 1.5), plano(f, 0.8), encuadre(f)];
  it('nunca sale de lo que se puede mostrar ni pasa de lo que se ve nítido', () => {
    for (const f of [...fotos, ...fotos.map(recienSubida)]) {
      const { crop, sharp, width } = f.views.completa!;
      const l = crop ?? { x: 0, y: 0, width: 1, height: 1 };
      for (const v of ventanas(f)) {
        expect(v.rect.x, f.id).toBeGreaterThanOrEqual(l.x - 0.005);
        expect(v.rect.y, f.id).toBeGreaterThanOrEqual(l.y - 0.005);
        expect(v.rect.x + v.rect.width, f.id).toBeLessThanOrEqual(l.x + l.width + 0.005);
        expect(v.rect.y + v.rect.height, f.id).toBeLessThanOrEqual(l.y + l.height + 0.005);
        expect(v.tope, f.id).toBeGreaterThan(0);
        // La medida de nitidez de cada foto, llevada a esta parte y un tercio más. Los recortes propios traen la suya.
        if (v.vista === 'completa') expect(v.tope).toBeLessThanOrEqual(Math.ceil((sharp / width) * width * 1.34));
        // La imagen cubre la ventana entera: ningún borde queda sin foto.
        const alto = (v.escala * v.forma) / (f.views[v.vista]!.width / f.views[v.vista]!.height);
        expect(v.x, f.id).toBeLessThanOrEqual(0.0001);
        expect(v.y, f.id).toBeLessThanOrEqual(0.0001);
        expect(v.x + v.escala, f.id).toBeGreaterThanOrEqual(0.9999);
        expect(v.y + alto, f.id).toBeGreaterThanOrEqual(0.997);
      }
    }
  });
  it('una foto recién subida, sin recortes, también tiene su primer plano', () => {
    for (const f of fotos.map(recienSubida)) { const v = cara(f); expect(v.vista).toBe('completa'); expect(v.rect.width).toBeLessThanOrEqual(1); expect(v.tope).toBeGreaterThan(400); }
  });
  it('dos ventanas iguales se reconocen, y dos fotos distintas no se parecen', () => {
    const [a, b] = fotos as [SitePhoto, SitePhoto];
    expect(parecido(cara(a), cara(a))).toBeCloseTo(1);
    expect(parecido(cara(a), cara(b))).toBe(0);
  });
});

describe('la fila de cada trabajo', () => {
  const casos: SiteProject[] = site.projects.flatMap((t) => [t, { ...t, word: 'Extraordinar' }, { ...t, word: 'Ñu' }, { ...t, notes: [], details: [], traits: [], cover: { ...t.cover, photo: recienSubida(t.cover.photo), vertical: 'completa', horizontal: 'completa' }, photos: [{ ...t.photos[0]!, photo: recienSubida(t.photos[0]!.photo) }] }]);
  it('la palabra nunca pesa más que las fotos', () => {
    for (const t of casos) { const f = fila(t, 0); const enFotos = f.general.forma + (f.cerca?.forma ?? 0); expect(f.k * f.e * f.e, `${t.key}: ${t.word}`).toBeLessThanOrEqual(enFotos * 0.65); }
  });
  it('si hay otra foto, muestra las dos; si hay una sola, el primer plano enseña algo distinto o no va', () => {
    for (const t of casos) {
      const { cerca, general } = fila(t, 0);
      if (t.photos.length > 1) expect(cerca!.foto.id, t.key).not.toBe(general.foto.id);
      else if (cerca) expect(cerca.cara / general.cara, t.key).toBeGreaterThanOrEqual(1.8);
    }
  });
  it('un rasgo se encuentra aunque el trabajo no tenga notas', () => {
    for (const t of casos) for (const r of ['ojos', 'piel', 'labios'] as const) expect(rasgo(t, r).tope).toBeGreaterThan(0);
  });
  it('hasta nueve van todos en grande; con más, el resto se compacta', () => {
    expect([1, 7, 9].map(cuantosEnGrande)).toEqual([1, 7, 9]);
    expect(cuantosEnGrande(30)).toBeLessThan(9);
  });
});

describe('las fotos enteras', () => {
  it('de una a treinta, entran todas, en orden, y ninguna fila queda baja', () => {
    for (let n = 0; n <= 30; n++) {
      const lista = Array.from({ length: n }, (_, i) => encuadre(fotos[i % fotos.length]!));
      const filas = enFilas(lista);
      expect(filas.flatMap((f) => f.partes.flatMap((p) => p.fotos)), String(n)).toEqual(lista);
      for (const f of filas) { if (f.partes.flatMap((p) => p.fotos).length > 1) expect(f.suma).toBeLessThanOrEqual(3.7); expect(f.tope).toBeGreaterThan(0); }
    }
  });
});
