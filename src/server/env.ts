import 'server-only';
import { z } from 'zod';

// Variables de entorno. Se validan al usarse por primera vez: un dato que falta falla con un mensaje claro.
//
// El sitio público funciona sin ninguna: muestra el contenido del repositorio. El panel, las consultas
// guardadas y la agenda necesitan DATABASE_URL y APP_SECRET.
const schema = z.object({
  DATABASE_URL: z.string().startsWith('postgres'),
  /** Secreto para firmar, cifrar y anonimizar direcciones IP. Al menos 32 caracteres. */
  APP_SECRET: z.string().min(32),
});

let cache: (z.output<typeof schema> & { SITE_URL: string }) | undefined;
export function env() {
  cache ??= { ...schema.parse(process.env), SITE_URL: siteUrl() };
  return cache;
}

// En una función de Netlify no hay garantía de que existan CONTEXT, URL o NETLIFY: next.config.ts las fija al
// compilar en estas tres, que llegan siempre.
const PLATAFORMA = process.env.PLATAFORMA ?? '';
const DESPLIEGUE = process.env.DESPLIEGUE ?? '';
const DIRECCION = process.env.DIRECCION ?? '';
/** Si había base al compilar. Fuera de una compilación (pruebas, comandos) no se sabe, y vale. */
const COMPILADO_CON_BASE = process.env.COMPILADO_CON_BASE ?? 'si';

export const onNetlify = () => PLATAFORMA === 'netlify';
/** Solo el despliegue que ven las clientas. Una vista previa nunca se indexa. */
export const isProduction = () => DESPLIEGUE === 'produccion';
/** Hasta dónde llega lo que se muestra sin base de datos (ver content/semilla.ts). */
export const alcance = () => (isProduction() ? 'publico' as const : onNetlify() ? 'enlace' as const : 'todo' as const);

/**
 * Hay base de datos configurada. Sin ella, el sitio se arma con el contenido del repositorio.
 * CONTENIDO=base lo prohíbe: si falta la conexión, falla en lugar de volver a la semilla, que podría
 * mostrar una foto ya retirada.
 *
 * Dos casos en los que se la ignora aunque esté configurada:
 * - el sitio se compiló sin ella: las páginas quedaron fijas y «Retirar ya» diría que sacó una foto que se sigue viendo;
 * - una vista previa de Netlify, que abre cualquiera con el enlace: no puede leer ni escribir la base de verdad.
 */
export function hasDatabase(): boolean {
  const vistaPrevia = onNetlify() && !isProduction() && process.env.BASE_EN_VISTA_PREVIA !== 'si';
  if (process.env.DATABASE_URL && COMPILADO_CON_BASE && !vistaPrevia) return true;
  if (process.env.CONTENIDO === 'base') throw new Error('CONTENIDO=base y falta DATABASE_URL: no se publica con el contenido semilla.');
  return false;
}
/** El panel puede funcionar: hay base y secreto. */
export const panelReady = () => hasDatabase() && (process.env.APP_SECRET?.length ?? 0) >= 32;

/** Dirección pública, sin barra final. */
export const siteUrl = () => (process.env.SITE_URL || DIRECCION || 'http://localhost:3400').replace(/\/+$/, '');
