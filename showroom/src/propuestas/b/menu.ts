import { mensajeGeneral, mensajeProduccion, rutas } from '@base/contenido';

const r = rutas('b');
export interface Entrada { nexo: [string, string]; texto: string; href: string }

/** El menú es el bloque de créditos del pie de un afiche: palabras altas y nexos chicos. */
export const cartel: Entrada[] = [
  { nexo: ['mirá', 'los'], texto: 'Trabajos', href: r.portfolio },
  { nexo: ['quién', 'es'], texto: 'Jenny', href: r.sobre },
  { nexo: ['para', 'vos'], texto: 'Maquillaje', href: r.servicio('maquillaje') },
  { nexo: ['para marcas', 'y equipos'], texto: 'Producciones', href: r.producciones },
];
export const alPie: Entrada[] = [
  { nexo: ['seguila', 'en'], texto: 'Instagram', href: r.instagram },
  { nexo: ['cómo usa', 'tus datos'], texto: 'Privacidad', href: r.privacidad },
];
export const escribile = (pagina: string) => ({ nexo: ['por', 'WhatsApp'] as [string, string], texto: 'Escribile', href: r.contacto, mensaje: pagina === 'producciones' ? mensajeProduccion : mensajeGeneral(pagina) });
