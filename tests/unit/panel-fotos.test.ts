// Lo que el panel dice de cada foto, y la cara que se marca con el dedo.
import { describe, expect, it } from 'vitest';
import { cara, rasgo } from '@/lib/encuadre';
import { comoSitio, faltaMarcar, type Foto } from '@/lib/panel/fotos';

const foto = (c: Partial<Foto> = {}): Foto => ({
  id: 'x', alt: 'Una foto', width: 3000, height: 4000, focal: { x: 50, y: 35 }, faceWidth: null, thumb: null, color: '#888888',
  views: [{ id: 'completa', name: 'Completa', alt: '', width: 3000, height: 4000, crop: null, sharp: 2000, src: '/a.webp', mini: '/a.webp' }],
  subjectPermission: 'autorizada', authorPermission: 'autorizada', permissionNote: 'Sí', provisionalUntil: null, adsAllowed: false, showsMinor: false, sourceUrl: null, retired: false, original: true, blockers: [], usedIn: [], ...c,
});

describe('marcar la cara', () => {
  it('se pide solo en las fotos listas que nadie marcó, y dice cuáles', () => {
    const marcada = foto({ faceWidth: 0.2 }), subiendo = foto({ views: [] });
    expect(faltaMarcar([marcada, undefined, subiendo])).toBeNull();
    expect(faltaMarcar([foto()])).toBe('Falta marcar la cara en la foto. Tocala: el sitio recorta a su alrededor.');
    expect(faltaMarcar([foto(), foto()])).toContain('en todas las fotos. Tocá cada una');
    expect(faltaMarcar([marcada, foto(), foto()])).toBe('Falta marcar la cara en las fotos 2 y 3. Tocá cada una: el sitio recorta a su alrededor.');
  });

  it('acerca los recortes: dos fotos sacadas a distinta distancia muestran la cara del mismo tamaño', () => {
    const lejos = comoSitio(foto(), { focalX: 50, focalY: 30, faceWidth: 0.12 }), cerca = comoSitio(foto(), { focalX: 45, focalY: 40, faceWidth: 0.3 });
    for (const recorte of [cara, (f: typeof lejos) => rasgo({ notes: [], cover: { photo: f, horizontal: 'completa', vertical: 'completa' } }, 'ojos', 1.25, 190)]) {
      expect(recorte(lejos).cara).toBeCloseTo(recorte(cerca).cara, 2);
    }
    // Sin marcar se recorta con más aire: nunca de más.
    expect(cara(comoSitio(foto(), { focalX: 50, focalY: 30, faceWidth: null })).rect.width).toBeGreaterThan(cara(lejos).rect.width);
  });
});
