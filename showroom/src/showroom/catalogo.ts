// Qué se muestra en el showroom: las cuatro propuestas, sus páginas y los tamaños de pantalla.
import type { Letra } from '@base/contenido';

export interface Propuesta { letra: Letra; nombre: string; pedido: string; idea: string; mirar: string; color: string; tinta: string }
export const propuestas: Propuesta[] = [
  { letra: 'a', nombre: 'La línea de cejas', pedido: 'Editorial Beauty', idea: 'En cualquier portfolio las fotos se alinean por el borde. Acá se alinean por las cejas.', mirar: 'El nombre entre las miradas de la portada, y cómo en el portfolio todas las cejas quedan a la misma altura.', color: '#b8bdc6', tinta: '#16141c' },
  { letra: 'b', nombre: 'El crédito es el titular', pedido: 'Celebrity & Fashion Artist', idea: 'El sitio es un afiche de cine: cada trabajo se presenta por quién hizo qué.', mirar: 'El afiche de la portada, la ficha de cada trabajo y la hoja de producción.', color: '#020202', tinta: '#f1efe9' },
  { letra: 'c', nombre: 'El pincel firma', pedido: 'Personal Brand Signature', idea: 'El pincel de la foto sigue de largo, sale del cuadro y se vuelve la jota de su nombre.', mirar: 'Las notas sobre cada cara y la consulta escrita como un mensaje.', color: '#d5dece', tinta: '#15170f' },
  { letra: 'd', nombre: 'Luz en escalones', pedido: 'Luxury Beauty Experience', idea: 'El glow es luz: cada foto la suelta hacia la página en franjas planas que se apagan.', mirar: 'Cómo la pregunta lleva a la consulta.', color: '#acc3cb', tinta: '#0e151b' },
];

export interface Pagina { id: string; nombre: string; archivo: string }
export const paginas: Pagina[] = [
  { id: 'inicio', nombre: 'Inicio', archivo: 'index.html' },
  { id: 'portfolio', nombre: 'Portfolio', archivo: 'portfolio.html' },
  { id: 'trabajo', nombre: 'Un trabajo', archivo: 'portfolio/sombra-lila-metalizada.html' },
  { id: 'serie', nombre: 'Un trabajo con dos fotos', archivo: 'portfolio/labio-coral-a-pincel.html' },
  { id: 'maquillaje', nombre: 'Maquillaje', archivo: 'maquillaje.html' },
  { id: 'producciones', nombre: 'Producciones', archivo: 'producciones.html' },
  { id: 'sobre', nombre: 'Sobre Jenny', archivo: 'sobre-jenny.html' },
  { id: 'contacto', nombre: 'Contacto', archivo: 'contacto.html' },
];

export interface Pantalla { id: string; nombre: string; ancho: number; alto: number; tipo: 'escritorio' | 'celular' }
/** En celular se muestra lo que de verdad se ve al abrir la página, descontando las barras del navegador. */
export const pantallas: Pantalla[] = [
  { id: 'escritorio', nombre: 'Escritorio · 1440 × 900', ancho: 1440, alto: 900, tipo: 'escritorio' },
  { id: 'notebook', nombre: 'Notebook · 1280 × 720', ancho: 1280, alto: 720, tipo: 'escritorio' },
  { id: 'tableta', nombre: 'Tableta · 820 × 1106', ancho: 820, alto: 1106, tipo: 'escritorio' },
  { id: 'iphone', nombre: 'iPhone · 390 × 664', ancho: 390, alto: 664, tipo: 'celular' },
  { id: 'android', nombre: 'Android · 360 × 640', ancho: 360, alto: 640, tipo: 'celular' },
];
