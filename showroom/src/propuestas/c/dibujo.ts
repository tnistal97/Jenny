// De dónde sale cada línea y dónde termina. Nada se ubica a mano: todo parte de las notas de cada trabajo (el punto
// de la foto, el texto y el tono medido ahí) y de dónde está la cara. Con cuarenta trabajos funciona igual.
import { anchoLegible, creditosPendientes, encuadres, puntoEn, srcFoto, vista, type Trabajo } from '@base/contenido';
import datos from '@contenido/proyectos.json';

export interface Nota { rasgo: string; texto: string; foto: string; punto: number[]; tono: string | null; ajena?: boolean }

const RASGO: Record<string, string> = { Ojos: 'ojos', Cejas: 'ojos', Delineado: 'ojos', Pestañas: 'ojos', Piel: 'piel', Rubor: 'piel', Labios: 'labios' };
export const rasgoDe = (n: Nota) => RASGO[n.rasgo.split(',')[0]!] ?? 'ojos';

/** El pelo, donde consta que lo hizo otra persona. Se marca un mechón: es la única línea cortada. En los demás
 *  trabajos nadie dijo quién peinó, así que el pelo no lleva ninguna línea. */
const PELO: Record<string, [number, number]> = { F03: [0.652, 0.53], F04: [0.594, 0.452] };

/** Las notas de una foto, en el orden en que se leen. Al final, lo que hizo otra persona. */
export function notasDe(t: Trabajo, foto: string): Nota[] {
  const suyas: Nota[] = t.notas.filter((n) => n.foto === foto);
  const pelo = PELO[foto];
  return t.aclaracion && pelo ? [...suyas, { rasgo: 'Peinado', texto: t.aclaracion, foto, punto: pelo, tono: null, ajena: true }] : suyas;
}
/** La nota que cuenta el trabajo: la primera del rasgo que manda. */
export const notaPrincipal = (t: Trabajo, foto = t.portada): Nota => {
  const de: Nota[] = t.notas.filter((n) => n.foto === foto);
  return de.find((n) => rasgoDe(n) === t.rasgos[0]) ?? de[0]!;
};

/** La nota que muestra lo que dice un texto: si habla de cejas, las cejas. Si no nombra ningún rasgo, la principal. */
const MUESTRA: Array<[RegExp, (n: Nota) => boolean]> = [
  [/ceja/i, (n) => n.rasgo === 'Cejas'],
  [/labio/i, (n) => rasgoDe(n) === 'labios'],
  [/ojo|línea|sombra|párpado/i, (n) => n.rasgo === 'Ojos'],
  [/rubor|piel/i, (n) => rasgoDe(n) === 'piel'],
  [/mitad de camino/i, (n) => /todavía|falta/i.test(n.texto)],
];
export const notaQueMuestra = (t: Trabajo, texto: string): Nota => {
  const pide = MUESTRA.find(([palabra]) => palabra.test(texto))?.[1];
  return t.notas.find((n) => n.foto === t.portada && pide?.(n)) ?? notaPrincipal(t);
};

/** Qué hizo Jenny y quién hizo el resto. Sin nombres mientras no estén verificados. */
export interface Credito { rol: string; quien: string; de: 'jenny' | 'otra' | 'falta' }
export const creditosDe = (t: Trabajo): Credito[] => [
  { rol: 'Maquillaje', quien: 'Jenny Rojas', de: 'jenny' },
  ...creditosPendientes(t).map((rol): Credito => (rol === 'Peinado' && t.aclaracion ? { rol, quien: 'de otra persona del equipo', de: 'otra' } : { rol, quien: 'a confirmar', de: 'falta' })),
];

// ───────────────────────── la cara y los encuadres ─────────────────────────

const CARAS = datos.fotos as unknown as Record<string, { cara: [number, number, number] }>;
/** Centro y ancho de la cara, en fracciones de un encuadre. El alto se estima: una cara mide 1,36 anchos. */
function caraEn(foto: string, cual: string) {
  const v = vista(foto, cual);
  const [x, y, w] = CARAS[foto]!.cara;
  const [rx, ry, rw, rh] = v.recorte;
  const ancho = w / rw;
  return { x: (x - rx) / rw, y: (y - ry) / rh, a: ancho / 2, b: (ancho * 1.36 * v.ancho) / v.alto / 2 };
}
export const tope = (foto: string, cual: string) => Math.floor(anchoLegible(foto, cual) * 1.33);
const contiene = (foto: string, cual: string, puntos: number[][]) => puntos.every((p) => puntoEn(foto, cual, p));

/** El encuadre más cercano donde entran todos los puntos y la foto todavía se ve nítida a `minimo` px. */
export function encuadreCercano(foto: string, puntos: number[][], minimo = 480): string {
  const verticales = ['retrato', 'tapa-vertical', 'vertical', 'completa'].filter((c) => encuadres(foto).includes(c));
  return verticales.find((c) => tope(foto, c) >= minimo && contiene(foto, c, puntos)) ?? 'completa';
}

// ───────────────────────── la carta: notas a los costados de la cara ─────────────────────────

export type Lado = 'i' | 'd';
export interface Tirada { nota: Nota; lado: Lado; x: number; y: number; /** Alto al que sale de la foto. */ sale: number }
export interface Carta { foto: string; vista: string; tope: number; p: number; /** Alto de la cara, para recortar sin cortarla. */ foco: number; tiradas: Tirada[] }

const ARRIBA = 0.08, ABAJO = 0.86, AIRE = 0.235, PASOS = 14;
/** Todas las maneras de repartir `n` renglones en el costado, con aire para que dos textos no se toquen. */
function repartos(n: number, desde = 0): number[][] {
  if (!n) return [[]];
  const sal: number[][] = [];
  const minimo = Math.ceil(AIRE / ((ABAJO - ARRIBA) / PASOS));
  for (let k = desde; k <= PASOS - (n - 1) * minimo; k++) for (const resto of repartos(n - 1, k + minimo)) sal.push([ARRIBA + ((ABAJO - ARRIBA) * k) / PASOS, ...resto]);
  return sal;
}
const cruzan = (a: number[], b: number[]) => {
  const g = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const [ax, ay, bx, by] = a as [number, number, number, number], [cx, cy, dx, dy] = b as [number, number, number, number];
  return g(ax, ay, bx, by, cx, cy) * g(ax, ay, bx, by, dx, dy) < 0 && g(cx, cy, dx, dy, ax, ay) * g(cx, cy, dx, dy, bx, by) < 0;
};

/** Una cara vista como mapa: dónde está cada punto y cuánto taparía una línea que sale de él hacia un costado. */
function mapa(notas: Nota[], foto: string, cual: string) {
  const v = vista(foto, cual);
  const p = v.alto / v.ancho;
  const { x: cx, y: cy, a, b } = caraEn(foto, cual);
  const puntos = notas.map((n) => puntoEn(foto, cual, n.punto)!);
  // Lo que no hay que tapar, en anchos de foto. Los dos ojos y las dos cejas se ubican por simetría.
  const alto = (rasgos: string[]) => { const ys = notas.flatMap((n, i) => (rasgos.includes(n.rasgo) ? [puntos[i]!.y * p] : [])); return ys.length ? ys.reduce((x, y) => x + y) / ys.length : null; };
  // El eje de la cara no siempre es su centro: de costado, los rasgos se corren. Se busca el más cercano al centro que
  // deje cada ojo de un lado y la boca en el medio.
  const cerca = (de: string) => notas.flatMap((n, i) => (rasgoDe(n) === de && n.rasgo !== 'Cejas' ? [puntos[i]!.x] : []));
  const sirve = (x: number) => cerca('ojos').every((o) => Math.abs(o - x) >= a * 0.2) && cerca('labios').every((l) => Math.abs(l - x) <= a * 0.3);
  const eje = Array.from({ length: 101 }, (_, k) => cx + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * a * 0.01).find(sirve) ?? cx;
  const zonas: number[][] = [];
  const [ojos, cejas] = [alto(['Ojos', 'Delineado', 'Pestañas']), alto(['Cejas'])];
  // Ceja, párpado y ojo son una sola zona: pasar entre la ceja y el ojo también tapa.
  const [arriba, abajo] = [cejas ?? (ojos ?? 0) - a * 0.3, (ojos ?? (cejas ?? 0) + a * 0.3) + a * 0.12];
  if (ojos || cejas) for (const m of [-1, 1]) zonas.push([eje + m * a * 0.5, (arriba + abajo) / 2, a * 0.36, (abajo - arriba) / 2 + a * 0.08]);
  notas.forEach((n, i) => { if (rasgoDe(n) === 'labios') zonas.push([puntos[i]!.x, puntos[i]!.y * p, a * 0.34, a * 0.16]); });
  // Si en la foto hay un espejo, la cara reflejada tampoco se tapa.
  const [rx, ry, rw, rh] = v.recorte;
  const detalles = datos.proyectos.flatMap((t) => t.detalles as Array<{ foto: string; rasgo: string; recorte: number[] }>);
  for (const d of detalles.filter((d) => d.foto === foto && d.rasgo === 'perfil')) {
    const [x, y, w, h] = d.recorte as [number, number, number, number];
    zonas.push([(x + w * 0.5 - rx) / rw, ((y + h * 0.36 - ry) / rh) * p, (w * 0.36) / rw, ((h * 0.3) / rh) * p]);
  }

  const tramo = (i: number, lado: Lado, sale: number) => [puntos[i]!.x, puntos[i]!.y * p, lado === 'i' ? 0 : 1, sale * p] as [number, number, number, number];
  const molestia = (i: number, lado: Lado, sale: number) => {
    const [x1, y1, x2, y2] = tramo(i, lado, sale);
    const largo = Math.hypot(x2 - x1, y2 - y1);
    let costo = largo * 0.35 + Math.abs(y2 - y1) * 0.12;
    for (let k = 1; k <= 60; k++) {
      const [x, y] = [x1 + ((x2 - x1) * k) / 60, y1 + ((y2 - y1) * k) / 60];
      if (((x - cx) / a) ** 2 + ((y - cy * p) / (b * p)) ** 2 < 1) costo += (largo / 60) * 2;
      if (Math.hypot(x - x1, y - y1) > a * 0.1 && zonas.some(([zx, zy, za, zb]) => ((x - zx!) / za!) ** 2 + ((y - zy!) / zb!) ** 2 < 1)) costo += (largo / 60) * 9;
    }
    puntos.forEach((q, j) => {
      if (j === i) return;
      const u = Math.max(0, Math.min(1, ((q.x - x1) * (x2 - x1) + (q.y * p - y1) * (y2 - y1)) / largo ** 2));
      if (Math.hypot(q.x - x1 - u * (x2 - x1), q.y * p - y1 - u * (y2 - y1)) < 0.03) costo += 0.6;
    });
    return costo;
  };
  return { p, puntos, tramo, molestia };
}

/**
 * Elige para cada nota el costado y la altura. Prueba todas las combinaciones y se queda con la que menos tapa:
 * cada línea sale de la cara por el camino más corto, esquiva ojos, cejas y boca, y ninguna se cruza con otra.
 */
export function carta(t: Trabajo, foto: string): Carta {
  const notas = notasDe(t, foto);
  const cual = encuadreCercano(foto, notas.map((n) => n.punto));
  const { p, puntos, tramo, molestia } = mapa(notas, foto, cual);

  let mejor: { costo: number; lados: Lado[]; sale: number[] } | undefined;
  for (let m = 0; m < 2 ** notas.length; m++) {
    const lados = notas.map((_, i) => (m & (1 << i) ? 'd' : 'i') as Lado);
    let costo = Math.abs(lados.filter((l) => l === 'i').length * 2 - notas.length) * 0.05;
    const sale = new Array<number>(notas.length).fill(0);
    let entra = true;
    for (const lado of ['i', 'd'] as const) {
      const de = notas.map((_, i) => i).filter((i) => lados[i] === lado).sort((i, j) => puntos[i]!.y - puntos[j]!.y);
      let bueno: { costo: number; ys: number[] } | undefined;
      for (const ys of repartos(de.length)) {
        const c = de.reduce((s, i, k) => s + molestia(i, lado, ys[k]!), 0);
        if (bueno && c >= bueno.costo) continue;
        const tramos = de.map((i, k) => tramo(i, lado, ys[k]!));
        if (tramos.some((x, i) => tramos.some((y, j) => j > i && cruzan(x, y)))) continue;
        bueno = { costo: c, ys };
      }
      if (!bueno) { entra = false; break; }
      costo += bueno.costo;
      de.forEach((i, k) => { sale[i] = bueno.ys[k]!; });
    }
    if (!entra || (mejor && costo >= mejor.costo)) continue;
    const todos = notas.map((_, i) => tramo(i, lados[i]!, sale[i]!));
    if (todos.some((x, i) => todos.some((y, j) => j > i && cruzan(x, y)))) continue;
    mejor = { costo, lados, sale };
  }
  if (!mejor) throw new Error(`${t.slug}: no hay forma de sacar ${notas.length} líneas de ${foto} sin que se crucen`);
  const { lados, sale } = mejor;
  return { foto, vista: cual, tope: tope(foto, cual), p, foco: Math.round(Math.min(1, Math.max(0, (caraEn(foto, cual).y - 0.43) / (1 - 1.08 / p) + 0.5)) * 100), tiradas: notas.map((nota, i) => ({ nota, lado: lados[i]!, x: puntos[i]!.x * 100, y: puntos[i]!.y * 100, sale: sale[i]! * 100 })) };
}

// ───────────────────────── la lupa: un rasgo de cerca, con su punto ─────────────────────────

/** Un recorte alrededor de un punto, de `lado` px de ancho. Se acerca hasta mostrar `acerca` caras, o hasta donde la
 *  foto aguanta. Va como fondo y no como <img>: es la misma foto repetida, y así no se baja si no se ve. */
export function lupa(foto: string, punto: number[], lado: number, acerca = 0.52, forma = 1) {
  const v = vista(foto);
  const { a } = caraEn(foto, 'completa');
  const q = puntoEn(foto, 'completa', punto)!;
  const ancho = Math.min(1, Math.max(a * 2 * acerca, lado / tope(foto, 'completa')));
  const alto = Math.min(1, (ancho * v.ancho) / v.alto / forma);
  const x0 = Math.min(Math.max(q.x - ancho / 2, 0), 1 - ancho), y0 = Math.min(Math.max(q.y - alto / 2, 0), 1 - alto);
  const pc = (n: number) => `${(n * 100).toFixed(2)}%`;
  const archivo = (densidad: number) => `url(${srcFoto((v.tamanos.find((t) => t.ancho >= (lado / ancho) * densidad * 0.9) ?? v.tamanos.at(-1)!).archivos.webp)})`;
  return {
    foto: `background:${v.color} ${archivo(1)} ${pc(x0 / (1 - ancho || 1))} ${pc(y0 / (1 - alto || 1))}/${pc(1 / ancho)} auto no-repeat;background-image:image-set(${archivo(1)} 1x,${archivo(2)} 2x)`,
    /** Dónde quedó el punto: de ahí sale la línea. */
    x: pc((q.x - x0) / ancho), y: pc((q.y - y0) / alto),
  };
}

// ───────────────────────── la lectura lenta: cada foto entra desde un costado ─────────────────────────

/** Una foto en la lista. Todo en centésimos: `ancho` de la página; `x`, `y` y `sale`, de la foto. */
export interface Obra { t: Trabajo; nota: Nota; foto: string; vista: string; tope: number; p: number; ancho: number; /** De qué lado entra la foto. */ entra: Lado; x: number; y: number; sale: number; /** Largo del hilo entre la foto y el nombre. */ hilo: number }

/** El compás de la página: ancha, alta, alta… Se repite, así que da lo mismo cuántos trabajos haya. El encuadre
 *  «horizontal» va antes que la foto completa: es el que deja afuera la frase del buzo en F09. */
const COMPAS = [
  { formas: ['horizontal', 'completa', 'tapa-horizontal'], apaisada: true, ancho: 60, hilo: 3 },
  { formas: ['tapa-vertical'], apaisada: false, ancho: 36, hilo: 9 },
  { formas: ['tapa-vertical'], apaisada: false, ancho: 40, hilo: 5 },
  { formas: ['horizontal', 'tapa-horizontal'], apaisada: true, ancho: 56, hilo: 3 },
  { formas: ['tapa-vertical'], apaisada: false, ancho: 34, hilo: 12 },
  { formas: ['tapa-vertical'], apaisada: false, ancho: 38, hilo: 7 },
];
const apaisada = (foto: string, cual: string) => vista(foto, cual).ancho > vista(foto, cual).alto;

/** Arma la lista sola, con cualquier cantidad de trabajos y en cualquier orden. `empieza` es el costado que prefiere la
 *  primera foto: si por ahí la línea cruza la cara, entra por el otro. */
export function obras(lista: Trabajo[], empieza: Lado = 'i'): Obra[] {
  const contra = (lado: Lado): Lado => (lado === 'i' ? 'd' : 'i');
  const alturas = Array.from({ length: 23 }, (_, k) => 0.12 + k * 0.03);
  const piezas = lista.map((t, i) => {
    const pide = COMPAS[i % COMPAS.length]!;
    const foto = t.portada;
    const nota = notaPrincipal(t);
    const sirve = (c: string) => encuadres(foto).includes(c) && puntoEn(foto, c, nota.punto) && apaisada(foto, c) === pide.apaisada;
    const cual = pide.formas.find(sirve) ?? encuadreCercano(foto, [nota.punto], 520);
    const notas = notasDe(t, foto).filter((x) => puntoEn(foto, cual, x.punto));
    const n = notas.findIndex((x) => x.rasgo === nota.rasgo);
    const m = mapa(notas, foto, cual);
    // Si la foto entra por la izquierda, la línea sale por la derecha.
    const cuesta = (entra: Lado, sale: number) => m.molestia(n, contra(entra), sale);
    return { t, pide, foto, nota, cual, p: m.p, punto: m.puntos[n]!, cuesta, lados: { i: Math.min(...alturas.map((y) => cuesta('i', y))), d: Math.min(...alturas.map((y) => cuesta('d', y))) } };
  });

  // De qué lado entra cada una: se alternan, salvo que alternar obligue a cruzar una cara. Se decide para toda la lista
  // junta, mirando también las que vienen.
  type Camino = { costo: number; lados: Lado[] };
  let caminos: Record<Lado, Camino> = { i: { costo: 0, lados: [] }, d: { costo: 0.01, lados: [] } };
  piezas.forEach((x, k) => {
    const sigue = (lado: Lado): Camino => {
      const de = (['i', 'd'] as const).map((antes) => ({ costo: caminos[antes].costo + x.lados[lado] + (k && antes === lado ? 0.6 : 0), lados: [...caminos[antes].lados, lado] }));
      return k ? de.sort((a, b) => a.costo - b.costo)[0]! : { costo: x.lados[lado] + (lado === empieza ? 0 : 0.6), lados: [lado] };
    };
    caminos = { i: sigue('i'), d: sigue('d') };
  });
  const lados = (caminos.i.costo <= caminos.d.costo ? caminos.i : caminos.d).lados;

  let previa: Obra | undefined;
  return piezas.map(({ t, pide, foto, nota, cual, p, punto, cuesta }, i) => {
    const entra = lados[i]!;
    // Un nombre muy alto no deja subir la foto y abre un hueco: también cuenta, medido en anchos de página.
    const hueco = (sale: number) => (previa && previa.entra !== entra ? Math.max(0, 9.5 - sale * pide.ancho * p - ((previa.sale / 100 - 1) * previa.ancho * previa.p + 14.8)) : 0);
    const sale = alturas.map((y) => ({ y, costo: cuesta(entra, y) + hueco(y) * 0.03 })).sort((a, b) => a.costo - b.costo)[0]!.y;
    return (previa = { t, nota, foto, vista: cual, tope: tope(foto, cual), p, ancho: pide.ancho, hilo: pide.hilo, entra, x: punto.x * 100, y: punto.y * 100, sale: sale * 100 });
  });
}
