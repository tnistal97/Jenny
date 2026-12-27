'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Currency } from '@/domain/estados';
import { quoteMessage } from '@/domain/mensajes';
import { avisar } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { enlaceDeWhatsapp, leerImporte, paraWhatsapp } from '@/lib/panel/consulta';
import { useEnvio } from '@/lib/panel/envio';
import { addDays, today } from '@/lib/fechas';
import { Area, Elegir, Texto } from '../campos';
import { Hoja } from '../Hoja';
import { Boton, copiar, Falla } from '../piezas';
import type { ConsultaAbierta } from './FichaDeConsulta';

const escribir = (n: number) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(n);

export function Presupuesto({ c, alCerrar }: { c: ConsultaAbierta; alCerrar: () => void }) {
  const router = useRouter();
  const { falla, enviar, ocupado } = useEnvio();
  const [importe, setImporte] = useState(c.quoteAmount ? escribir(c.quoteAmount) : '');
  const [moneda, setMoneda] = useState<Currency>(c.quoteCurrency);
  const [detalle, setDetalle] = useState(c.quoteDetail ?? '');
  const [hasta, setHasta] = useState(c.quoteValidUntil ?? addDays(today(), 7));
  const [problema, setProblema] = useState<string>();
  const monto = leerImporte(importe);
  const mensaje = monto ? quoteMessage({ name: c.contactName?.split(/\s+/)[0], amount: monto, currency: moneda, detail: detalle, date: c.eventDate, validUntil: hasta || null }) : null;
  const numero = paraWhatsapp(c.contactPhone);

  async function guardar(mandado: boolean) {
    // Una que ya está confirmada no vuelve atrás porque se le mande otro valor.
    const avanza = mandado && ['nueva', 'contactada', 'presupuestada'].includes(c.status);
    // Se manda justo cuando se abre WhatsApp: que el pedido termine aunque el iPhone cambie de aplicación.
    const r = await enviar(async () => {
      const x = await accion('consulta.guardar', { id: c.id, fields: { quoteAmount: monto, quoteCurrency: moneda, quoteDetail: detalle || null, quoteValidUntil: hasta || null } }, { alCerrar: mandado });
      if (!x.ok || !avanza) return x;
      return accion('consulta.estado', { id: c.id, status: 'presupuestada', note: `Presupuesto: ${moneda === 'USD' ? 'US$' : '$'} ${escribir(monto!)}` }, { alCerrar: mandado });
    });
    if (r?.ok) { avisar(avanza ? 'Presupuesto guardado. Quedó en «Presupuestada».' : 'Presupuesto guardado.'); alCerrar(); router.refresh(); }
  }
  const falta = () => { setProblema('Escribí el importe: 80.000'); };
  return (
    <Hoja titulo="Presupuesto" alCerrar={alCerrar}>
      <div className="dos">
        <Texto rotulo="Importe" inputMode="decimal" valor={importe} alCambiar={(v) => { setImporte(v); setProblema(undefined); }} problema={problema ?? (importe && !monto ? 'No se entiende el importe.' : undefined)} placeholder="80.000" autoComplete="off" />
        <Elegir rotulo="Moneda" valor={moneda} alCambiar={(m) => setMoneda(m as Currency)} opciones={[['ARS', 'Pesos'], ['USD', 'Dólares']]} />
      </div>
      <Area rotulo="Qué incluye" rows={2} valor={detalle} letras={600} alCambiar={setDetalle} placeholder="Maquillaje y peinado, con prueba" />
      <Texto rotulo="Vale hasta el" type="date" valor={hasta} alCambiar={setHasta} ayuda="Si lo dejás vacío, el mensaje no dice hasta cuándo." />
      <div className="campo"><span className="rotulo">El mensaje</span>{mensaje ? <p className="mensaje">{mensaje}</p> : <p className="suave">Con el importe, el mensaje se arma solo.</p>}</div>
      <Falla falla={falla} />
      {numero && mensaje ? (
        // Un enlace y no un botón: abrir WhatsApp tiene que ser la respuesta directa al toque.
        <a className="boton principal entero" href={enlaceDeWhatsapp(c.contactPhone, mensaje)} target="_blank" rel="noopener" onClick={() => void guardar(true)}>Mandarlo por WhatsApp</a>
      ) : numero ? <Boton principal entero onClick={falta}>Mandarlo por WhatsApp</Boton> : (
        <Boton principal entero ocupado={ocupado} onClick={async () => { if (!mensaje) { falta(); return; } const listo = await copiar(mensaje); await guardar(true); if (listo) avisar('Mensaje copiado. Pegalo donde estén hablando.'); }}>Copiar el mensaje</Boton>
      )}
      <div><button type="button" className="texto-boton" onClick={() => { if (monto) void guardar(false); else falta(); }}>Guardarlo sin mandar</button></div>
    </Hoja>
  );
}
