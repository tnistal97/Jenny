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
export interface Tirada { nota: Nota; lado: Lado; x: number; y: number; /** Dónde dobla, a lo ancho. */ codo: number; /** Alto al que sale de la foto. */ sale: number }
export interface Carta { foto: string; vista: string; tope: number; p: number; /** Alto de la cara, para recortar sin cortarla. */ foco: number; tiradas: Tirada[] }

const ARRIBA = 0.08, ABAJO = 0.86, AIRE = 0.235, PASOS = 26;
/** El trazo de una línea sobre la foto, del nombre al punto. Empieza en un borde, o a un ancho dado si el nombre está dentro
 *  de la foto. Se corta al llegar al anillo, de `radio` % del ancho: el punto medido queda a la vista. */
export const trazoDe = ({ x, y, codo, sale }: { x: number; y: number; codo: number; sale: number }, desde: Lado | number, p: number, radio = 1.25) => {
  const largo = Math.hypot(codo - x, (sale - y) * p), f = largo > radio ? radio / largo : 0, n = (v: number) => +v.toFixed(2);
  return `M${desde === 'i' ? 0 : desde === 'd' ? 100 : desde} ${n(sale * p)}H${n(codo)}L${n(x + (codo - x) * f)} ${n((y + (sale - y) * f) * p)}`;
};
/** Todas las maneras de repartir `n` renglones en el costado, con aire para que dos textos no se toquen. */
function repartos(n: number, desde = 0): number[][] {
  if (!n) return [[]];
  const sal: number[][] = [];
  const minimo = Math.ceil(AIRE / ((ABAJO - ARRIBA) / PASOS));
  for (let k = desde; k <= PASOS - (n - 1) * minimo; k++) for (const resto of repartos(n - 1, k + minimo)) sal.push([ARRIBA + ((ABAJO - ARRIBA) * k) / PASOS, ...resto]);
  return sal;
}
const ordenes = (de: number[]): number[][] => (de.length < 2 ? [de] : de.flatMap((x, i) => ordenes(de.filter((_, j) => j !== i)).map((resto) => [x, ...resto])));
type P2 = [number, number];
/** Dos líneas, cada una con su codo: ¿se cortan en algún tramo? */
const cruzan = (a: number[][], b: number[][]) => {
  const g = ([px, py]: P2, [qx, qy]: P2, [rx, ry]: P2) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const corta = (p: P2, q: P2, r: P2, t: P2) => g(p, q, r) * g(p, q, t) < 0 && g(r, t, p) * g(r, t, q) < 0;
  return a.slice(1).some((q, i) => b.slice(1).some((t, j) => corta(a[i] as P2, q as P2, b[j] as P2, t as P2)));
};

/** Las dos pupilas, medidas en cada foto (fracciones, primero la de la izquierda). Dicen dónde están los ojos y cuánto se
 *  inclina la cabeza. A una foto nueva sin este dato se le estiman por simetría. */
const OJOS: Record<string, [number, number][]> = {
  F02: [[0.4191, 0.2356], [0.5288, 0.2268]], F03: [[0.4758, 0.36], [0.551, 0.358]], F04: [[0.4765, 0.2962], [0.5434, 0.2996]],
  F05: [[0.4163, 0.1672], [0.4917, 0.1523]], F06: [[0.4385, 0.4575], [0.536, 0.4495]], F07: [[0.4138, 0.3411], [0.4727, 0.3434]],
  F09: [[0.47, 0.246], [0.5652, 0.2414]], F10: [[0.4207, 0.3024], [0.5591, 0.3017]],
};
/** Lo que una línea no puede pisar si no es su rasgo: un óvalo por ojo con su párpado, por ceja y por boca. */
interface Zona { de: 'ojo' | 'ceja' | 'boca'; x: number; y: number; a: number; b: number }
const ZONA_DE: Record<string, Zona['de']> = { Cejas: 'ceja', Ojos: 'ojo', Delineado: 'ojo', Pestañas: 'ojo' };
/** Por dónde sale una línea: del punto al codo, y del codo derecho hasta el borde, a la altura del nombre. */
interface Salida { costo: number; codo: number }

/** Una cara vista como mapa: dónde está cada punto, qué no hay que tapar y cuál es la mejor salida para cada línea.
 *  Todo se mide en anchos de foto, también lo alto. */
export function mapa(notas: Nota[], foto: string, cual: string) {
  const v = vista(foto, cual);
  const p = v.alto / v.ancho, [rx, ry, rw, rh] = v.recorte;
  const en = ([x, y]: number[]): P2 => [(x! - rx) / rw, ((y! - ry) / rh) * p];
  const puntos = notas.map((n) => en(n.punto));
  const centro = en(CARAS[foto]!.cara), a = CARAS[foto]!.cara[2] / rw / 2;
  const de = (rasgos: string[]) => puntos.filter((_, i) => rasgos.includes(notas[i]!.rasgo));

  // Los ojos: medidos, o a los costados del centro y a la altura de sus notas.
  const suyos = de(['Ojos', 'Delineado', 'Pestañas']);
  const alto = suyos.length ? suyos.reduce((s, q) => s + q[1], 0) / suyos.length : centro[1] - a * 0.2;
  const [izq, der] = (OJOS[foto]?.map(en) ?? [[centro[0] - a * 0.48, alto], [centro[0] + a * 0.48, alto]]) as [P2, P2];
  const medio: P2 = [(izq[0] + der[0]) / 2, (izq[1] + der[1]) / 2], giro = Math.atan2(der[1] - izq[1], der[0] - izq[0]), abre = Math.hypot(der[0] - izq[0], der[1] - izq[1]) / 2;
  /** De la foto a la cara derecha: el origen queda entre los ojos y la inclinación desaparece. */
  const derecha = ([x, y]: P2): P2 => [(x - medio[0]) * Math.cos(giro) + (y - medio[1]) * Math.sin(giro), (y - medio[1]) * Math.cos(giro) - (x - medio[0]) * Math.sin(giro)];

  const ceja = Math.min(-a * 0.2, ...de(['Cejas']).map((q) => derecha(q)[1]));
  const [cx, cy] = derecha(centro);
  // El párpado va con el ojo: pasar entre la ceja y el ojo también tapa maquillaje. De tres cuartos, el lado que se aleja
  // es más angosto: no puede medir más que la cara que queda ahí.
  const zonas: Zona[] = [-1, 1].flatMap((m) => {
    const queda = Math.max(a * 0.18, a + m * cx - abre + a * 0.04);
    return [
      { de: 'ojo' as const, x: m * abre, y: (ceja + a * 0.18) / 2, a: Math.min(a * 0.34, queda), b: (a * 0.18 - ceja) / 2 },
      { de: 'ceja' as const, x: m * (abre + a * 0.03), y: ceja, a: Math.min(a * 0.4, queda), b: a * 0.1 },
    ];
  });
  // La nota de los labios suele marcar el de abajo: la boca va centrada entre su punto y el eje, y sube un poco.
  notas.forEach((n, i) => { if (rasgoDe(n) === 'labios') { const [x, y] = derecha(puntos[i]!); zonas.push({ de: 'boca', x: x / 2, y: y - a * 0.06, a: a * 0.4, b: a * 0.2 }); } });
  // Si en la foto hay un espejo, la cara reflejada tampoco se tapa.
  const reflejos = (datos.proyectos.flatMap((t) => t.detalles) as Array<{ foto: string; rasgo: string; recorte: number[] }>).filter((d) => d.foto === foto && d.rasgo === 'perfil')
    .map(({ recorte: [x, y, w, h] }) => ({ c: en([x! + w! * 0.5, y! + h! * 0.36]), a: (w! * 0.36) / rw, b: ((h! * 0.3) / rh) * p }));
  // El rasgo propio es el más cercano de los suyos: la otra ceja ya es ajena.
  const propia = notas.map((n, i) => {
    const [x, y] = derecha(puntos[i]!), cual = rasgoDe(n) === 'labios' ? 'boca' : ZONA_DE[n.rasgo];
    return zonas.filter((z) => z.de === cual).sort((c, d) => Math.hypot(c.x - x, c.y - y) - Math.hypot(d.x - x, d.y - y))[0];
  });

  const recorrido = (i: number, lado: Lado, sale: number, codo: number): P2[] => [puntos[i]!, [codo, sale * p], [lado === 'i' ? 0 : 1, sale * p]];
  const dentro = (x: number, y: number, z: { x: number; y: number; a: number; b: number }, m = 0) => ((x - z.x) / (z.a + m)) ** 2 + ((y - z.y) / (z.b + m)) ** 2 < 1;
  /** Cuánto molesta un recorrido. Pisar un rasgo ajeno pesa más que cualquier rodeo; cruzar entero el propio también tapa. */
  const pesar = (i: number, camino: P2[]) => {
    let costo = 0;
    for (let s = 1; s < camino.length; s++) {
      const [x1, y1] = camino[s - 1]!, [x2, y2] = camino[s]!;
      const largo = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(largo / 0.008);
      // La diagonal, corta: lo que sobra se recorre derecho y afuera de la cara.
      costo += largo * (s === 1 ? 0.4 : 0.25);
      for (let k = 1; k <= n; k++) {
        const q: P2 = [x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n], [x, y] = derecha(q);
        if (dentro(x, y, { x: cx, y: cy, a, b: a * 1.36 })) costo += (largo / n) * (y < ceja ? 8 : 10);
        for (const z of zonas) if (dentro(x, y, z, z === propia[i] ? 0 : a * 0.05)) costo += (largo / n) * (z === propia[i] ? 12 : 60);
        for (const r of reflejos) if (dentro(q[0], q[1], { x: r.c[0], y: r.c[1], a: r.a, b: r.b })) costo += (largo / n) * 60;
      }
      puntos.forEach(([qx, qy], j) => {
        if (j === i || !largo) return;
        const u = Math.max(0, Math.min(1, ((qx - x1) * (x2 - x1) + (qy - y1) * (y2 - y1)) / largo ** 2));
        if (Math.hypot(qx - x1 - u * (x2 - x1), qy - y1 - u * (y2 - y1)) < 0.03) costo += 0.6;
      });
    }
    return costo;
  };
  const memoria = new Map<string, Salida>();
  /** La mejor salida hacia un costado, a una altura: se prueban todos los codos, del punto hacia afuera. */
  const salida = (i: number, lado: Lado, sale: number): Salida => {
    const clave = `${i}${lado}${sale.toFixed(3)}`, ya = memoria.get(clave);
    if (ya) return ya;
    const [x, y] = puntos[i]!, sube = Math.abs(sale * p - y);
    let mejor: Salida = { costo: Infinity, codo: 0 };
    for (let d = 0.01; ; d += 0.01) {
      const codo = lado === 'i' ? Math.max(0, x - d) : Math.min(1, x + d);
      // Diagonales parejas, cerca de los 45 grados: un codo muy cerrado parece un error.
      const costo = pesar(i, recorrido(i, lado, sale, codo)) + (sube > 0.02 ? Math.abs(Math.atan2(sube, Math.abs(codo - x)) - Math.PI / 4) * 0.08 : 0);
      if (costo < mejor.costo) mejor = { costo, codo };
      if (codo === 0 || codo === 1) break;
    }
    memoria.set(clave, mejor);
    return mejor;
  };
  return { p, puntos: puntos.map(([x, y]) => ({ x, y: y / p })), recorrido, salida };
}

/**
 * Elige para cada nota el costado y la altura. Prueba todas las combinaciones y se queda con la que menos tapa:
 * cada línea sale de la cara por el camino más corto, dobla afuera y sigue derecha hasta el nombre. Ninguna pisa un ojo,
 * una ceja o una boca que no sea la suya, y ninguna se cruza con otra.
 */
export function carta(t: Trabajo, foto: string): Carta {
  const notas = notasDe(t, foto);
  const cual = encuadreCercano(foto, notas.map((n) => n.punto));
  const { p, puntos, recorrido, salida } = mapa(notas, foto, cual);
  const linea = (i: number, lado: Lado, sale: number) => recorrido(i, lado, sale, salida(i, lado, sale).codo);

  let mejor: { costo: number; lados: Lado[]; sale: number[] } | undefined;
  for (let m = 0; m < 2 ** notas.length; m++) {
    const lados = notas.map((_, i) => (m & (1 << i) ? 'd' : 'i') as Lado);
    let costo = Math.abs(lados.filter((l) => l === 'i').length * 2 - notas.length) * 0.03;
    const sale = new Array<number>(notas.length).fill(0);
    let entra = true;
    for (const lado of ['i', 'd'] as const) {
      // Los nombres no tienen por qué ir en el orden de los puntos: a veces la boca sale mejor por abajo de todo.
      const de = notas.map((_, i) => i).filter((i) => lados[i] === lado);
      let bueno: { costo: number; orden: number[]; ys: number[] } | undefined;
      for (const orden of ordenes(de)) for (const ys of repartos(de.length)) {
        const c = orden.reduce((s, i, k) => s + salida(i, lado, ys[k]!).costo, 0);
        if (bueno && c >= bueno.costo) continue;
        const tramos = orden.map((i, k) => linea(i, lado, ys[k]!));
        if (tramos.some((x, i) => tramos.some((y, j) => j > i && cruzan(x, y)))) continue;
        bueno = { costo: c, orden, ys };
      }
      if (!bueno) { entra = false; break; }
      costo += bueno.costo;
      bueno.orden.forEach((i, k) => { sale[i] = bueno.ys[k]!; });
    }
    if (!entra || (mejor && costo >= mejor.costo)) continue;
    const todos = notas.map((_, i) => linea(i, lados[i]!, sale[i]!));
    if (todos.some((x, i) => todos.some((y, j) => j > i && cruzan(x, y)))) continue;
    mejor = { costo, lados, sale };
  }
  if (!mejor) throw new Error(`${t.slug}: no hay forma de sacar ${notas.length} líneas de ${foto} sin que se crucen`);
  const { lados, sale } = mejor;
  return { foto, vista: cual, tope: tope(foto, cual), p, foco: Math.round(Math.min(1, Math.max(0, (caraEn(foto, cual).y - 0.43) / (1 - 1.08 / p) + 0.5)) * 100), tiradas: notas.map((nota, i) => ({ nota, lado: lados[i]!, x: puntos[i]!.x * 100, y: puntos[i]!.y * 100, codo: salida(i, lados[i]!, sale[i]!).codo * 100, sale: sale[i]! * 100 })) };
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

/** Una foto en la lista. Todo en centésimos: `ancho` de la página; `x`, `y`, `codo` y `sale`, de la foto. */
export interface Obra { t: Trabajo; nota: Nota; foto: string; vista: string; tope: number; p: number; ancho: number; /** De qué lado entra la foto. */ entra: Lado; x: number; y: number; codo: number; sale: number; /** Largo del hilo entre la foto y el nombre. */ hilo: number }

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
    const saca = (entra: Lado, sale: number) => m.salida(n, contra(entra), sale);
    const cuesta = (entra: Lado, sale: number) => saca(entra, sale).costo;
    return { t, pide, foto, nota, cual, p: m.p, punto: m.puntos[n]!, saca, cuesta, lados: { i: Math.min(...alturas.map((y) => cuesta('i', y))), d: Math.min(...alturas.map((y) => cuesta('d', y))) } };
  });

  // De qué lado entra cada una: se alternan, salvo que alternar obligue a cruzar una cara. Se decide para toda la lista
  // junta, mirando también las que vienen.
  type Camino = { costo: number; lados: Lado[] };
  let caminos: Record<Lado, Camino> = { i: { costo: 0, lados: [] }, d: { costo: 0.01, lados: [] } };
  piezas.forEach((x, k) => {
    const sigue = (lado: Lado): Camino => {
      const de = (['i', 'd'] as const).map((antes) => ({ costo: caminos[antes].costo + x.lados[lado] + (k && antes === lado ? 0.4 : 0), lados: [...caminos[antes].lados, lado] }));
      return k ? de.sort((a, b) => a.costo - b.costo)[0]! : { costo: x.lados[lado] + (lado === empieza ? 0 : 0.4), lados: [lado] };
    };
    caminos = { i: sigue('i'), d: sigue('d') };
  });
  const lados = (caminos.i.costo <= caminos.d.costo ? caminos.i : caminos.d).lados;

  let previa: Obra | undefined;
  return piezas.map(({ t, pide, foto, nota, cual, p, punto, saca, cuesta }, i) => {
    const entra = lados[i]!;
    // Un nombre muy alto no deja subir la foto y abre un hueco: también cuenta, medido en anchos de página.
    const hueco = (sale: number) => (previa && previa.entra !== entra ? Math.max(0, 9.5 - sale * pide.ancho * p - ((previa.sale / 100 - 1) * previa.ancho * previa.p + 14.8)) : 0);
    const sale = alturas.map((y) => ({ y, costo: cuesta(entra, y) + hueco(y) * 0.03 })).sort((a, b) => a.costo - b.costo)[0]!.y;
    return (previa = { t, nota, foto, vista: cual, tope: tope(foto, cual), p, ancho: pide.ancho, hilo: pide.hilo, entra, x: punto.x * 100, y: punto.y * 100, codo: saca(entra, sale).codo * 100, sale: sale * 100 });
  });
}
