import 'server-only';
import type { Entrega } from '@/lib/pedido';
import { panelReady } from './env';

/** A dónde va lo que se envía desde el sitio. Sin base y sin formularios activados, el sitio no promete recibir nada. */
export const deliveryMode = (): Entrega => (panelReady() ? 'base' : process.env.FORMULARIOS === 'netlify' ? 'netlify' : 'mensaje');
