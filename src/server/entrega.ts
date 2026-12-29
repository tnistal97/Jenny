import 'server-only';
import type { Entrega } from '@/lib/pedido';
import { panelReady } from './env';

/** A dónde va lo que se envía desde el sitio. Sin base, el sitio no promete recibir nada. */
export const deliveryMode = (): Entrega => (panelReady() ? 'base' : 'mensaje');
