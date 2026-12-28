// Cómo se llama y dónde se edita cada cosa del sitio.
import type { DocumentKind } from '@/domain/estados';
import { PAGES, type PageKey } from '@/domain/paginas';

export type Editable = Exclude<DocumentKind, 'ajuste'>;
interface Tipo { /** Dónde está su lista. */ ruta: string; uno: string; muchos: string; sinNombre: string; femenino?: boolean }
export const TIPOS: Record<Editable, Tipo> = {
  proyecto: { ruta: '/panel/trabajos/', uno: 'trabajo', muchos: 'Trabajos', sinNombre: 'Trabajo sin título' },
  pagina: { ruta: '/panel/mas/textos/', uno: 'texto', muchos: 'Textos', sinNombre: 'Página' },
  servicio: { ruta: '/panel/mas/servicios/', uno: 'servicio', muchos: 'Servicios', sinNombre: 'Servicio sin nombre' },
  pregunta: { ruta: '/panel/mas/preguntas/', uno: 'pregunta', muchos: 'Preguntas', sinNombre: 'Pregunta sin escribir', femenino: true },
  categoria: { ruta: '/panel/mas/categorias/', uno: 'categoría', muchos: 'Categorías', sinNombre: 'Categoría sin nombre', femenino: true },
  testimonio: { ruta: '/panel/mas/testimonios/', uno: 'testimonio', muchos: 'Testimonios', sinNombre: 'Testimonio sin nombre' },
  publicacion: { ruta: '/panel/mas/instagram/', uno: 'publicación', muchos: 'Instagram', sinNombre: 'Publicación sin enlace', femenino: true },
};
export const esEditable = (kind: DocumentKind): kind is Editable => kind !== 'ajuste';

/** Una página fija se abre por su nombre; lo demás, por su identificador. */
export const rutaDe = (kind: Editable, d: { id: string; key: string }) => `${TIPOS[kind].ruta}${kind === 'pagina' ? d.key : d.id}/`;

/** Lo que la identifica en una lista: su título, su nombre o su pregunta. */
export function nombreDe(kind: Editable, key: string, contenido: unknown): string {
  const c = contenido as Partial<Record<'title' | 'name' | 'question' | 'author' | 'caption' | 'url', string | null>>;
  if (kind === 'pagina') return PAGES[key as PageKey]?.label ?? key;
  return (c.title || c.name || c.question || c.author || c.caption || c.url || '').trim() || TIPOS[kind].sinNombre;
}
