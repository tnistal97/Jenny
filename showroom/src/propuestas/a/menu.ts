import { rutas } from '@base/contenido';
const r = rutas('a');
export const izquierda = [
  { id: 'portfolio', nombre: 'Trabajos', href: r.portfolio },
  { id: 'maquillaje', nombre: 'Maquillaje', href: r.servicio('maquillaje') },
  { id: 'producciones', nombre: 'Producciones', href: r.producciones },
];
export const derecha = [
  { id: 'sobre-jenny', nombre: 'Sobre Jenny', href: r.sobre },
  { id: 'contacto', nombre: 'Contacto', href: r.contacto },
];
export const todo = [...izquierda, ...derecha];
