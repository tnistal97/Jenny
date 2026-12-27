// El aviso que aparece abajo: «Publicado», «Se archivó · Deshacer». Uno por vez: el nuevo reemplaza al anterior.
import { crearAlmacen } from './almacen';

export interface Aviso { id: number; texto: string; boton?: { texto: string; hacer: () => void }; enlace?: { texto: string; ruta: string } }
export const avisoVisible = crearAlmacen<Aviso | null>(null);

/** Tiempo para arrepentirse de algo que se ordenó, ocultó o archivó. */
export const SEGUNDOS_PARA_DESHACER = 8;

let ultimo = 0;
let reloj: ReturnType<typeof setTimeout> | undefined;
let vence = 0;
let resta = 0;

export const cerrarAviso = () => { clearTimeout(reloj); avisoVisible.poner(null); };
const contar = (ms: number) => { clearTimeout(reloj); vence = Date.now() + ms; reloj = setTimeout(cerrarAviso, ms); };
/** Mientras tiene el dedo o el foco encima, el tiempo no corre. */
export const pausarAviso = () => { resta = Math.max(0, vence - Date.now()); clearTimeout(reloj); };
export const seguirAviso = () => { if (avisoVisible.leer()) contar(Math.max(resta, 1_500)); };

export function avisar(texto: string, extra: Omit<Aviso, 'id' | 'texto'> = {}) {
  avisoVisible.poner({ id: ++ultimo, texto, ...extra });
  contar(extra.boton || extra.enlace ? SEGUNDOS_PARA_DESHACER * 1000 : 4_500);
}
export const avisarConDeshacer = (texto: string, deshacer: () => void) => avisar(texto, { boton: { texto: 'Deshacer', hacer: deshacer } });
