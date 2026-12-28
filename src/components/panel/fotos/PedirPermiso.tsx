'use client';
import { useState } from 'react';
import { normalizePhone } from '@/domain/consultas';
import { permissionMessage, whatsappUrl } from '@/domain/mensajes';
import { Interruptor, Texto, Una } from '../campos';
import { Hoja } from '../Hoja';

/** Arma el mensaje para pedir permiso. Lo manda ella, desde su WhatsApp. */
export function PedirPermiso({ a, alCerrar }: { a: 'persona' | 'autor'; alCerrar: () => void }) {
  const [para, setPara] = useState(a);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [publicidad, setPublicidad] = useState(false);
  const mensaje = permissionMessage({ to: para, name: nombre, ads: publicidad });
  const numero = normalizePhone(telefono);
  const raro = telefono.trim() !== '' && !numero;
  return (
    <Hoja titulo="Pedir permiso" alCerrar={alCerrar}>
      <Una rotulo="¿A quién?" valor={para} alCambiar={setPara} opciones={[['persona', 'A quien aparece'], ['autor', 'A quien sacó las fotos']]} />
      <Texto rotulo="Nombre" valor={nombre} alCambiar={setNombre} autoComplete="off" autoCapitalize="words" enterKeyHint="next" />
      <Texto rotulo="WhatsApp (opcional)" type="tel" inputMode="tel" autoComplete="off" placeholder="11 2233 4455" valor={telefono} alCambiar={setTelefono}
        ayuda={raro ? undefined : 'Sin el número, elegís el chat cuando se abra WhatsApp.'} problema={raro ? 'Escribilo con el código de área: 11 2233 4455.' : undefined} />
      <Interruptor rotulo="También para publicidad" valor={publicidad} alCambiar={setPublicidad} ayuda="Usar una foto en un anuncio es otro permiso." />
      <p className="mensaje">{mensaje}</p>
      <a className="boton principal entero" href={numero ? whatsappUrl(numero, mensaje) : whatsappUrl('', mensaje)} target="_blank" rel="noopener">Abrir WhatsApp</a>
      <p className="chico suave">Mandale también la foto en el mismo chat. Cuando te conteste, marcá qué dijo y anotá la constancia.</p>
    </Hoja>
  );
}
