// Las páginas fijas del sitio y qué se puede editar en cada una. El panel arma el formulario con esta lista
// y el sitio lee los mismos campos: Jenny cambia palabras y fotos, no la maqueta.

export interface PageField {
  id: string;
  label: string;
  /** linea: un renglón · texto: varios párrafos (renglón en blanco = párrafo) · foto: una foto y su encuadre */
  kind: 'linea' | 'texto' | 'foto';
  max?: number;
  help?: string;
  /** Admite palabras unidas a un trabajo: «[Un lila](sombra-lila)». En el panel se eligen, no se escriben. */
  links?: boolean;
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
    label: 'Inicio', path: '/', purpose: 'Lo primero que se ve: un trabajo, quién sos y cómo escribirte.',
    fields: [
      { id: 'portada', label: 'Foto de portada', kind: 'foto', help: 'La que se ve apenas se abre el sitio, al lado de tu nombre y del mismo alto. Un primer plano de la cara, bien nítido. Necesita los dos permisos.' },
      { id: 'titulo', label: 'Presentación', kind: 'linea', max: 90, required: true, help: 'Oficio y ciudad. Es lo que lee Google.' },
      { id: 'presentacion', label: 'Quién sos, en dos renglones', kind: 'texto', max: 320, help: 'Va en Inicio, con un enlace a «Sobre Jenny». Vacío, no aparece.' },
      { id: 'trabajosTitulo', label: 'Título de los trabajos', kind: 'linea', max: 60 },
      { id: 'filosofiaTitulo', label: 'Título de tu manera de trabajar', kind: 'linea', max: 90 },
      { id: 'filosofia', label: 'Tu manera de trabajar', kind: 'texto', max: 700, links: true, help: 'Cada trabajo que nombres se ve de cerca debajo del texto.' },
      { id: 'produccionesTitulo', label: 'Título de producciones', kind: 'linea', max: 90 },
      { id: 'producciones', label: 'Texto de producciones', kind: 'texto', max: 400 },
      { id: 'cierreTitulo', label: 'Título del contacto', kind: 'linea', max: 90 },
      { id: 'cierre', label: 'Texto del contacto', kind: 'texto', max: 300 },
    ],
  },
  portfolio: {
    label: 'Portfolio', path: '/portfolio/', purpose: 'Todos los trabajos.',
    fields: [
      { id: 'titulo', label: 'Título', kind: 'linea', max: 60, required: true },
      { id: 'bajada', label: 'Texto debajo del título', kind: 'linea', max: 200 },
      { id: 'comparadorTitulo', label: 'Título de la comparación', kind: 'linea', max: 60, help: 'El mismo rasgo en trabajos distintos.' },
      { id: 'comparador', label: 'Texto de la comparación', kind: 'linea', max: 200 },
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
      { id: 'foto', label: 'Tu retrato', kind: 'foto', help: 'Una foto tuya. Si no hay, la página se arma sin retrato.' },
      { id: 'fotoTrabajo', label: 'Una foto trabajando', kind: 'foto' },
      { id: 'titulo', label: 'Título', kind: 'linea', max: 90, required: true },
      { id: 'texto', label: 'Tu historia', kind: 'texto', max: 2500, required: true },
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
