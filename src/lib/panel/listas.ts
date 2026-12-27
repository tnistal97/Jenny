// Las listas de Más: qué dice cada una y con qué dato se empieza una entrada nueva.
import type { Editable } from './tipos';

export interface DefinicionDeLista {
  kind: Exclude<Editable, 'proyecto' | 'pagina'>;
  bajada: string;
  vacia: string;
  nuevo: { boton: string; campo: string; rotulo: string; ayuda?: string; enlace?: boolean };
  /** Se ve en el sitio solo si está prendido en Ajustes. */
  modulo?: 'testimonios' | 'instagram';
}
export const LISTAS: Record<string, DefinicionDeLista> = {
  servicios: { kind: 'servicio', bajada: 'En el orden del menú.', vacia: 'Contá qué hacés: un servicio por oficio alcanza.', nuevo: { boton: 'Nuevo servicio', campo: 'name', rotulo: 'Nombre', ayuda: 'Corto, como en un menú: «Maquillaje».' } },
  preguntas: { kind: 'pregunta', bajada: 'Se ven en Inicio. Las de marcas y producciones, en su página, cuando hay dos.', vacia: 'Anotá la primera pregunta que siempre te hacen por WhatsApp.', nuevo: { boton: 'Nueva pregunta', campo: 'question', rotulo: 'Pregunta', ayuda: 'Como te la hacen: «¿Venís a domicilio?».' } },
  categorias: { kind: 'categoria', bajada: 'Para qué se hizo cada trabajo.', vacia: 'Sirven para agrupar trabajos cuando haya muchos.', nuevo: { boton: 'Nueva categoría', campo: 'name', rotulo: 'Nombre' } },
  testimonios: { kind: 'testimonio', bajada: 'Lo que dijeron de tu trabajo.', vacia: 'Un comentario público no es un permiso. Pedíselo y cargalo acá.', nuevo: { boton: 'Nuevo testimonio', campo: 'author', rotulo: '¿Quién lo dijo?', ayuda: 'Como quiera aparecer.' }, modulo: 'testimonios' },
  instagram: { kind: 'publicacion', bajada: 'Publicaciones que elegís vos, en el orden que quieras.', vacia: 'Pegá el enlace de una publicación o de un reel y elegile una tapa.', nuevo: { boton: 'Nueva publicación', campo: 'url', rotulo: 'Enlace de Instagram', ayuda: 'Los tres puntos de la publicación, «Copiar enlace».', enlace: true }, modulo: 'instagram' },
};
