import { cifra, medir } from './letra';

/** Renglones justificados al mismo ancho, como un afiche de tipos de madera: el que tiene menos letras sale más alto. */
export interface Renglon { texto: string; clase?: string }

const CALLE = 0.032; // aire entre renglones, en anchos de la pila

export function apilar(renglones: Array<{ texto: string }>) {
  const medidas = renglones.map((r) => medir(r.texto));
  // Una tilde pide más aire arriba y la cola de una Q, más aire abajo. En el primer renglón la tilde sobresale.
  const aires = medidas.map((m, i) => {
    if (i === 0) return 0;
    const cola = medidas[i - 1]!.baja / medidas[i - 1]!.k;
    const tilde = m.sube / m.k;
    return cola || tilde ? cola + tilde + CALLE * 0.5 : CALLE;
  });
  const alto = medidas.reduce((s, m, i) => s + 1 / m.k + aires[i]!, 0);
  return { proporcion: 1 / alto, renglones: medidas.map((m, i) => ({ k: cifra(m.k), izq: cifra(m.izq), aire: cifra(aires[i]!) })) };
}

/** El titular de todo el sitio: el oficio y, más alto, el renglón de Jenny. */
export const credito = (oficio: string): Renglon[] => [{ texto: oficio }, { texto: 'Jenny', clase: 'jenny' }, { texto: 'Rojas', clase: 'jenny' }];
