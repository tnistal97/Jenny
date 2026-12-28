// Los mensajes de WhatsApp que se arman con lo que la persona completó. Funcionan si se envían tal cual:
// sin corchetes ni huecos. Lo que falta no aparece.

export interface Consulta { servicios: string[]; fecha: string; zona: string; detalle: string; nombre: string; referencia?: string }
export interface Pedido {
  tipo: string; servicios: string[]; personas: string; fecha: string; fechaADefinir: boolean; duracion: string; lugar: string;
  nombre: string; empresa: string; email: string; whatsapp: string; detalle: string; referencia?: string;
}

/** Opciones del pedido, con la forma en que se nombran dentro de una oración. */
export const TIPOS_DE_PRODUCCION: ReadonlyArray<{ id: string; nombre: string; frase: string }> = [
  { id: 'campana', nombre: 'Campaña o publicidad', frase: 'una campaña' },
  { id: 'editorial', nombre: 'Editorial o revista', frase: 'una editorial' },
  { id: 'lookbook', nombre: 'Lookbook o e-commerce', frase: 'un lookbook' },
  { id: 'contenido', nombre: 'Contenido para redes o video', frase: 'contenido para redes' },
  { id: 'evento', nombre: 'Desfile o evento', frase: 'un desfile o evento' },
  { id: 'otra', nombre: 'Otra', frase: 'una producción' },
];
export const DURACIONES = ['Media jornada (4 h)', 'Jornada (8 h)', 'Más de un día', 'Todavía no sé'] as const;

export const enumerar = (items: string[]) => (items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`);
const oracion = (t: string) => { const v = t.trim().replace(/\s+/g, ' '); return v && !/[.!?…]$/.test(v) ? `${v}.` : v; };
const dia = (iso: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const f = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(f.getTime()) ? '' : new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(f).replace(',', '');
};

/** Código corto para reconocer el mensaje. Sin letras ni números que se confundan. */
export function codigo(azar: () => number = Math.random): string {
  const letras = 'ACDEFGHJKLMNPQRTUVWXY34679';
  return Array.from({ length: 4 }, () => letras[Math.floor(azar() * letras.length)]).join('');
}

export function armarConsulta(c: Consulta, pagina: string, ref: string): string {
  const cuando = dia(c.fecha);
  // Si no marcó nada, no se decide por ella: queda como una consulta abierta.
  const tema = c.servicios.length ? `Te consulto por ${enumerar(c.servicios.map((s) => s.toLowerCase()))}` : 'Te quiero hacer una consulta';
  const como = c.referencia ? `, en la línea de «${c.referencia}»` : '';
  const partes = [
    c.nombre.trim() ? `Hola Jenny, soy ${c.nombre.trim()}.` : 'Hola Jenny, vengo de tu web.',
    `${tema}${cuando ? ` para el ${cuando}` : ''}${c.zona.trim() ? `, en ${c.zona.trim()}` : ''}${como}.`,
    oracion(c.detalle),
    cuando ? '¿Podés ese día?' : '¿Cómo trabajás y cuánto sale?',
  ];
  return `${partes.filter(Boolean).join(' ')} (web: ${pagina} · ${ref})`;
}

export function armarPedido(p: Pedido, ref: string): string {
  const cuando = p.fechaADefinir ? 'con fecha a definir' : dia(p.fecha);
  const datos = [cuando, p.lugar.trim() && `en ${p.lugar.trim()}`, p.personas && `${p.personas} ${p.personas === '1' ? 'persona' : 'personas'}`, enumerar(p.servicios.map((s) => s.toLowerCase()))].filter(Boolean);
  const quien = [p.nombre.trim() && `soy ${p.nombre.trim()}`, p.empresa.trim() && `de ${p.empresa.trim()}`].filter(Boolean).join(', ');
  const para = TIPOS_DE_PRODUCCION.find((t) => t.id === p.tipo)?.frase ?? 'una producción';
  return `Hola Jenny${quien ? `, ${quien}` : ''}. Te mandé desde la web un pedido para ${para}${datos.length ? `: ${datos.join(', ')}` : ''}. ¿Lo pudiste ver? (web: pedido P-${ref})`;
}
