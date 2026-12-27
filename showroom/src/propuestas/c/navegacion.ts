import { rutas } from '@base/contenido';

export const r = rutas('c');
/** Todo el sitio, en el orden del menú. */
export const menu = [
  { nombre: 'Trabajos', href: r.portfolio },
  { nombre: 'Maquillaje', href: r.servicio('maquillaje') },
  { nombre: 'Producciones', href: r.producciones },
  { nombre: 'Sobre Jenny', href: r.sobre },
  { nombre: 'Contacto', href: r.contacto },
];
/** La acción principal, con el mismo nombre en todo el sitio. */
export const ESCRIBIR = 'Escribile por WhatsApp';
