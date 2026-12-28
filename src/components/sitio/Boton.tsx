// Los botones de la versión original: una píldora en mayúsculas espaciadas y un ícono que se corre al pasar por encima.
import type { ReactNode } from 'react';
import { Flecha, WhatsApp } from './Iconos';
import type { Accion } from './navegacion';

export const enlaceDe = (a: Accion) => ({ href: a.href, ...(a.wa ? { 'data-wa': '' } : {}) });
/** La acción principal: escribirle. Con el logo de WhatsApp solo si abre WhatsApp. */
export const BotonEscribir = ({ accion, children, className }: { accion: Accion; children?: ReactNode; className?: string }) => (
  <a className={['boton', className].filter(Boolean).join(' ')} {...enlaceDe(accion)}>{children ?? accion.texto}<span className="boton-icono">{accion.wa ? <WhatsApp /> : <Flecha />}</span>{accion.wa && <span className="oculto"> por WhatsApp</span>}</a>
);
export const BotonLinea = ({ href, children, icono = <Flecha /> }: { href: string; children: ReactNode; icono?: ReactNode }) => (
  <a className="boton boton-linea" href={href}>{children}<span className="boton-icono">{icono}</span></a>
);
/** Enlace en mayúsculas con flecha: «Ver todos los trabajos». */
export const EnlaceFlecha = ({ href, children }: { href: string; children: ReactNode }) => <a className="enlace-flecha" href={href}>{children}<Flecha /></a>;
