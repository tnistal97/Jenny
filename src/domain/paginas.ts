// Las páginas fijas del sitio y qué se puede editar en cada una. El panel arma el formulario con esta lista
// y el sitio lee los mismos campos: Jenny cambia palabras y fotos, no la maqueta.

export interface PageField {
  id: string;
  label: string;
  /** linea: un renglón · texto: varios párrafos (renglón en blanco = párrafo) · foto: una foto y su encuadre */
  kind: 'linea' | 'texto' | 'foto';
  max?: number;
  help?: string;
  required?: boolean;
}
export interface PageDefinition {
  label: string;
  /** Dirección pública, con barra final. */
  path: string;
  /** Para qué sirve la página: se lo dice el panel a Jenny. */
  purpose: string;
  fields: readonly PageField[];
  /** Es una parte de otra página: no tiene título ni descripción propios en Google. */
  parte?: boolean;
}

const paginas = {
  inicio: {
    label: 'Inicio', path: '/', purpose: 'Lo primero que se ve: vos, tus trabajos, tus servicios y cómo escribirte.',
    fields: [
      { id: 'portada', label: 'Foto de portada', kind: 'foto', help: 'La que se ve apenas se abre el sitio, a la derecha del título. Mejor vertical y bien nítida.' },
      { id: 'antetitulo', label: 'Línea chica de arriba', kind: 'linea', max: 80 },
      { id: 'titulo', label: 'Título', kind: 'linea', max: 40, required: true },
      { id: 'tituloCursiva', label: 'Título, en cursiva', kind: 'linea', max: 40 },
      { id: 'presentacion', label: 'Tu presentación', kind: 'texto', max: 320 },
      { id: 'trabajosTitulo', label: 'Título de los trabajos', kind: 'linea', max: 60 },
      { id: 'filosofia', label: 'Tu frase', kind: 'texto', max: 240, help: 'Grande, en el medio de la página. Lo que pongas entre asteriscos va en cursiva: *firma*.' },
      { id: 'clientasTitulo', label: 'Título de «Confían en mí»', kind: 'linea', max: 120 },
      { id: 'clientas', label: 'Clientas destacadas', kind: 'texto', max: 600, help: 'Un nombre por renglón. Solo personas que maquillaste y que están de acuerdo con aparecer. Vacío, la sección no se ve.' },
      { id: 'clientasPie', label: 'Texto debajo de los nombres', kind: 'linea', max: 120 },
      { id: 'voces', label: 'Comentarios de tu Instagram', kind: 'texto', max: 1500, help: 'Uno por renglón, tal cual lo escribieron: @cuenta: el comentario. Vacío, la sección no se ve.' },
      ...[1, 2, 3, 4, 5, 6].map((n): PageField => ({ id: `mosaico${n}`, label: `Foto ${n} de «Más trabajos»`, kind: 'foto' })),
      { id: 'cierreEtiqueta', label: 'Cierre: línea chica', kind: 'linea', max: 60 },
      { id: 'cierreTitulo', label: 'Cierre: título', kind: 'linea', max: 60 },
      { id: 'cierreCursiva', label: 'Cierre: título, en cursiva', kind: 'linea', max: 60 },
      { id: 'produccionesTitulo', label: 'Título de producciones', kind: 'linea', max: 90 },
      { id: 'producciones', label: 'Texto de producciones', kind: 'texto', max: 400 },
      { id: 'consultaTitulo', label: 'Título de la consulta', kind: 'linea', max: 90, help: 'Arriba del formulario, en Servicios.' },
      { id: 'consulta', label: 'Texto de la consulta', kind: 'texto', max: 300 },
    ],
  },
  portfolio: {
    label: 'Portfolio', path: '/portfolio/', purpose: 'Todos los trabajos.',
    fields: [
      { id: 'titulo', label: 'Título', kind: 'linea', max: 60, required: true },
      { id: 'bajada', label: 'Texto debajo del título', kind: 'texto', max: 300 },
    ],
  },
  servicios: {
    label: 'Servicios', path: '/servicios/', purpose: 'Qué hacés: maquillaje, peinado y cejas. Cada servicio se edita en «Servicios».',
    fields: [
      { id: 'titulo', label: 'Título', kind: 'linea', max: 90, required: true },
      { id: 'bajada', label: 'Texto debajo del título', kind: 'texto', max: 300 },
    ],
  },
  producciones: {
    label: 'Producciones', path: '/producciones/', purpose: 'Para marcas, fotógrafos, productoras, agencias y creadoras.',
    fields: [
      { id: 'foto', label: 'Foto', kind: 'foto' },
      { id: 'titulo', label: 'Título', kind: 'linea', max: 90, required: true },
      { id: 'bajada', label: 'Texto debajo del título', kind: 'texto', max: 400 },
      { id: 'como', label: 'Cómo trabajás en una producción', kind: 'texto', max: 900 },
      { id: 'presupuestoTitulo', label: 'Título de cómo se presupuesta', kind: 'linea', max: 90 },
      { id: 'presupuesto', label: 'Cómo se presupuesta', kind: 'texto', max: 400 },
      { id: 'pedidoTitulo', label: 'Título del pedido', kind: 'linea', max: 90 },
      { id: 'pedido', label: 'Texto del pedido', kind: 'texto', max: 300 },
    ],
  },
  'sobre-jenny': {
    label: 'Sobre Jenny', path: '/sobre-jenny/', purpose: 'Quién sos y cómo trabajás, con tus palabras.',
    fields: [
      { id: 'foto', label: 'La foto', kind: 'foto', help: 'Se ve en Inicio y en esta página, al lado de tu historia.' },
      { id: 'fotoTrabajo', label: 'Una foto trabajando', kind: 'foto' },
      { id: 'titulo', label: 'Título', kind: 'linea', max: 90, required: true },
      { id: 'tituloCursiva', label: 'Título, en cursiva', kind: 'linea', max: 60 },
      { id: 'texto', label: 'Tu historia', kind: 'texto', max: 2500, required: true, help: 'Se ve también en Inicio.' },
      { id: 'puntos', label: 'Lo que te distingue', kind: 'texto', max: 500, help: 'Uno por renglón, hasta seis.' },
      { id: 'datos', label: 'Cuatro datos', kind: 'texto', max: 300, help: 'Uno por renglón, con dos puntos: «Dewy: glow skin».' },
      { id: 'maneraTitulo', label: 'Título de tu manera de trabajar', kind: 'linea', max: 90 },
      { id: 'manera', label: 'Tu manera de trabajar', kind: 'texto', max: 1500 },
      { id: 'formacion', label: 'Formación y experiencia', kind: 'texto', max: 1200, help: 'Solo lo que puedas respaldar.' },
    ],
  },
  contacto: {
    label: 'Contacto', path: '/contacto/', purpose: 'Cómo escribirte.',
    fields: [
      { id: 'titulo', label: 'Título', kind: 'linea', max: 90, required: true },
      { id: 'bajada', label: 'Texto debajo del título', kind: 'texto', max: 300 },
    ],
  },
  preguntas: {
    label: 'Preguntas', path: '/', parte: true, purpose: 'Lo que siempre te preguntan. Se ven en Inicio.',
    fields: [{ id: 'titulo', label: 'Título', kind: 'linea', max: 90, required: true }],
  },
  privacidad: {
    label: 'Privacidad', path: '/privacidad/', purpose: 'Qué se hace con los datos de quien te escribe.',
    fields: [{ id: 'titulo', label: 'Título', kind: 'linea', max: 90, required: true }, { id: 'texto', label: 'Tu parte', kind: 'texto', max: 4000, required: true, help: 'Quién sos y dónde ubicarte. Lo que el sitio guarda, las cookies y los derechos se agregan solos, según lo que esté prendido.' }],
  },
} satisfies Record<string, PageDefinition>;

export type PageKey = keyof typeof paginas;
export const PAGES: Record<PageKey, PageDefinition> = paginas;
export const PAGE_KEYS = Object.keys(PAGES) as PageKey[];
