// El mensaje que se manda, escrito entero: se lee antes de abrir WhatsApp. En papel, como todo lo que se escribe.
import { conTilde } from '@/lib/letra';
import type { Accion } from './navegacion';

export function Mensaje({ mensaje, accion, id }: { mensaje: string; accion: Accion; id?: string }) {
  return (
    <section className="mensaje papel" id={id} aria-label="Escribile a Jenny" data-contacto="">
      <p className="mensaje-texto">{mensaje.replace(/\s*\(web:.*\)$/, '')}</p>
      <div className="mensaje-pie">
        <a className={['boton', 'alta', conTilde(accion.texto)].filter(Boolean).join(' ')} href={accion.href} {...(accion.wa ? { 'data-wa': '' } : {})}>{accion.texto}</a>
        {accion.wa && <p className="menor">Se abre el chat con el mensaje escrito. Lo podés cambiar antes de enviarlo.</p>}
      </div>
    </section>
  );
}
