// Las reglas que componen el sitio: qué palabra se agranda, qué parte de cada foto se ve y cómo se arma cada fila.
import { describe, expect, it } from 'vitest';
import { seedPhotos, seedSite } from '@/content/semilla';
import { disclaimerOf, type SitePhoto, type SiteProject } from '@/domain/sitio';
import { cuantosEnGrande, enFilas, fila } from '@/lib/cartel';
import { cara, encuadre, parecido, plano, rasgo, type Ventana } from '@/lib/encuadre';
import { apilar, medir, partirTitulo } from '@/lib/letra';
import { nombrados, sinAusentes } from '@/lib/oraciones';
import { elegirMuestra } from '@/components/sitio/Muestra';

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
  it('manda la foto: la palabra mide dos tercios del alto y ocupa, como mucho, un tercio de lo que ocupan las fotos', () => {
    for (const t of casos) {
      const f = fila(t, 0); const enFotos = f.general.forma + (f.cerca?.forma ?? 0);
      expect(f.e, t.key).toBeLessThanOrEqual(0.667);
      expect(f.k * f.e * f.e, `${t.key}: ${t.word}`).toBeLessThanOrEqual(enFotos * 0.34);
    }
  });
  it('si hay otra foto, muestra las dos; si hay una sola, en el primer plano la cara se ve bastante más grande o no va', () => {
    for (const t of casos) {
      const { cerca, general } = fila(t, 0);
      if (t.photos.length > 1) expect(cerca!.foto.id, t.key).not.toBe(general.foto.id);
      else if (cerca) expect((cerca.cara * cerca.forma) / (general.cara * general.forma), t.key).toBeGreaterThanOrEqual(1.5);
    }
  });
  it('si la foto da, el primer plano se ensancha sin agrandarse, así la fila llega a los dos márgenes en una pantalla de 1920', () => {
    for (const t of site.projects) { const f = fila(t, 0); if (f.cerca) expect(f.largo, t.key).toBeGreaterThanOrEqual(1840); expect(f.largo).toBeGreaterThanOrEqual(Math.floor(f.suma * f.tope) - 1); }
  });
  it('un rasgo se encuentra aunque el trabajo no tenga notas', () => {
    for (const t of casos) for (const r of ['ojos', 'piel', 'labios'] as const) expect(rasgo(t, r).tope).toBeGreaterThan(0);
  });
  it('hasta nueve van todos en grande; con más, el resto se compacta', () => {
    expect([1, 7, 9].map(cuantosEnGrande)).toEqual([1, 7, 9]);
    expect(cuantosEnGrande(30)).toBeLessThan(9);
  });
});

describe('lo que Jenny escribe para que se aclare siempre', () => {
  const peinado = { role: 'Peinado', name: 'Persona de Prueba', account: null };
  const t = (disclaimer: string, credits: SiteProject['credits'] = []) => ({ ...site.projects[0]!, disclaimer, credits });
  it('va con sus palabras; solo la del peinado se cambia por el nombre, cuando está verificado', () => {
    expect(disclaimerOf(t('El peinado es de otra persona del equipo.'))).toBe('El peinado es de otra persona del equipo.');
    expect(disclaimerOf(t('El peinado es de otra persona del equipo.', [peinado]))).toBe('Peinado: Persona de Prueba.');
    expect(disclaimerOf(t('El vestuario es de una marca amiga.', [peinado]))).toBe('El vestuario es de una marca amiga.');
  });
});

describe('los trabajos que se muestran antes del pedido', () => {
  const [uno, dos, tres] = site.projects as [SiteProject, SiteProject, SiteProject];
  it('hasta cuatro, sin repetir el de la foto de arriba; con dos van los dos y con uno no va ninguno', () => {
    expect(elegirMuestra(site.projects, uno)).toHaveLength(4);
    expect(elegirMuestra(site.projects, uno)).not.toContain(uno);
    expect(elegirMuestra([uno, dos, tres], uno)).toEqual([dos, tres]);
    expect(elegirMuestra([uno, dos], uno)).toEqual([uno, dos]);
    expect(elegirMuestra([uno], uno)).toEqual([]);
    expect(elegirMuestra([])).toEqual([]);
  });
  it('primero, los que Jenny marcó para producciones', () => {
    expect(elegirMuestra([{ ...dos, audience: 'clienta' }, { ...tres, audience: 'produccion' }]).map((t) => t.key)).toEqual([tres.key, dos.key]);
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

describe('un texto que nombra trabajos', () => {
  const texto = '[Un lila](lila) que rodea el ojo. [Un coral](coral) puesto a pincel. Cada trabajo se puede ver entero.';
  it('no habla de los que no se ven', () => {
    expect(nombrados(texto)).toEqual(['lila', 'coral']);
    expect(sinAusentes(texto, () => true)).toBe(texto);
    expect(sinAusentes(texto, (k) => k === 'lila')).toBe('[Un lila](lila) que rodea el ojo. Cada trabajo se puede ver entero.');
    expect(sinAusentes('Un texto sin enlaces.', () => false)).toBe('Un texto sin enlaces.');
  });
});
