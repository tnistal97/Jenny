'use client';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState, useTransition } from 'react';
import type { ProductionBrief } from '@/db/schema';
import { DURATION_LABEL, PRODUCTION_SERVICE_LABEL } from '@/domain/consultas';
import { type Currency, INQUIRY_STATUS_LABEL, INQUIRY_STATUSES, type InquiryKind, type InquiryStatus, type Source, SOURCE_LABEL } from '@/domain/estados';
import { enumerar } from '@/domain/mensajes';
import { avisar, avisarConDeshacer } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { enlaceDeWhatsapp, paraWhatsapp, saludo, telefonoLindo } from '@/lib/panel/consulta';
import { useEnvio } from '@/lib/panel/envio';
import { useGuardador } from '@/lib/panel/guardador';
import { diaCompleto, mayuscula, momento, vence } from '@/lib/panel/palabras';
import type { InquiryItem } from '@/server/consultas';
import { Area, Elegir, Una } from '../campos';
import { Guardado } from '../editor/Guardado';
import { Hoja } from '../Hoja';
import { Identidad } from '../Identidad';
import { Pantalla } from '../Pantalla';
import { Boton, Falla } from '../piezas';
import { Confirmar } from './Confirmar';
import { EditarDatos } from './EditarDatos';
import { FilaDeConsulta, tipoDeConsulta } from './FilaDeConsulta';
import { Presupuesto } from './Presupuesto';

export interface ConsultaAbierta {
  id: string; ref: string; kind: InquiryKind; status: InquiryStatus; suspicious: boolean; createdAt: string; source: Source; campaign: string | null; page: string | null;
  contactName: string | null; contactPhone: string | null; contactEmail: string | null; contactInstagram: string | null;
  eventDate: string | null; location: string | null; people: number | null; brief: ProductionBrief; message: string | null; notes: string | null;
  quoteAmount: number | null; quoteCurrency: Currency; quoteDetail: string | null; quoteValidUntil: string | null;
}
interface Suceso { id: string; at: string; from: InquiryStatus | null; to: InquiryStatus | null; note: string | null }
type Abierta = 'datos' | 'presupuesto' | 'confirmar' | 'no-avanzo' | 'borrar' | null;

const MOTIVOS = ['No coincidió la fecha', 'Por el precio', 'No contestó más', 'No es lo que hago'];
export const plata = (monto: number, moneda: Currency) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: moneda, maximumFractionDigits: Number.isInteger(monto) ? 0 : 2 }).format(monto);

export function FichaDeConsulta({ consulta: c, historia, otras, conAgenda }: { consulta: ConsultaAbierta; historia: Suceso[]; otras: InquiryItem[]; conAgenda: boolean }) {
  const router = useRouter();
  const [hoja, setHoja] = useState<Abierta>(null);
  const [motivo, setMotivo] = useState('');
  const { ocupado, falla, enviar } = useEnvio();
  // Las notas pueden hablar de la clienta: no se respaldan en el celular.
  const [notas, g] = useGuardador<{ notes: string }, unknown>(`notas:${c.id}`, { inicial: { notes: c.notes ?? '' }, guardar: (v, alCerrar) => accion('consulta.guardar', { id: c.id, fields: { notes: v.notes || null } }, { alCerrar }) });
  // Lo que acaba de elegir se ve en el momento, y cede cuando llega la consulta actualizada.
  const [elegido, setElegido] = useState<InquiryStatus | null>(null);
  const [, actualizando] = useTransition();
  const alDia = () => actualizando(() => { setElegido(null); router.refresh(); });
  const cerrar = () => setHoja(null);
  const anonima = !c.contactName && !c.contactPhone && !c.contactEmail && !c.contactInstagram && !c.message;

  async function pasarA(status: InquiryStatus, nota?: string): Promise<boolean> {
    const antes = c.status;
    setElegido(status);
    // Puede ser justo cuando se abre WhatsApp: que el pedido termine aunque el iPhone cambie de aplicación.
    const r = await enviar(() => accion('consulta.estado', { id: c.id, status, note: nota || null }, { alCerrar: true }));
    alDia();
    if (!r?.ok) return false;
    if (status !== antes) avisarConDeshacer(`Ahora está en «${INQUIRY_STATUS_LABEL[status]}».`, () => { setElegido(antes); void accion('consulta.estado', { id: c.id, status: antes }).then((v) => { if (!v.ok) avisar(v.message); alDia(); }); });
    return true;
  }
  /** Abrió el chat para contestar: deja de ser nueva. Si no contestó, lo deshace. */
  const contesto = () => { if (c.status === 'nueva') void pasarA('contactada'); };
  const resolver = async (real: boolean) => {
    const r = await enviar(() => accion('consulta.sospechosa', { id: c.id, real }));
    if (!r?.ok) return;
    avisar(real ? 'Pasó a las consultas nuevas.' : 'Descartada.');
    if (real) router.refresh(); else { router.push('/panel/consultas/?ver=sospechosas'); router.refresh(); }
  };

  const numero = paraWhatsapp(c.contactPhone);
  const correo = c.contactEmail && `mailto:${c.contactEmail}?subject=${encodeURIComponent('Tu consulta a Jenny Rojas')}&body=${encodeURIComponent(`${saludo({ name: c.contactName, eventDate: c.eventDate })}\n\n`)}`;
  const directo = c.contactInstagram && `https://ig.me/m/${encodeURIComponent(c.contactInstagram)}`;
  const canales: Array<[texto: string, url: string]> = [
    ...(numero ? [['Responder por WhatsApp', enlaceDeWhatsapp(c.contactPhone, saludo({ name: c.contactName, eventDate: c.eventDate }))] as [string, string]] : []),
    ...(directo ? [[numero ? 'Instagram' : 'Responder por Instagram', directo] as [string, string]] : []),
    ...(correo ? [[numero || directo ? 'Mail' : 'Responder por mail', correo] as [string, string]] : []),
  ].slice(0, 2);

  const servicios = (c.brief.services ?? []).map((s) => PRODUCTION_SERVICE_LABEL[s as keyof typeof PRODUCTION_SERVICE_LABEL] ?? s);
  const datos: Array<[string, ReactNode]> = [
    ['Fecha', c.eventDate ? mayuscula(diaCompleto(c.eventDate)) : c.brief.dateTbd ? 'Todavía no está definida' : null],
    ['Lugar', c.location], ['Personas', c.people], ['Qué necesita', mayuscula(enumerar(servicios.map((s) => s.toLowerCase())))],
    ['Duración', c.brief.duration ? DURATION_LABEL[c.brief.duration as keyof typeof DURATION_LABEL] : null], ['Marca o productora', c.brief.company],
    ['Le gustó', c.brief.reference && `«${c.brief.reference}»`], ['WhatsApp', c.contactPhone && telefonoLindo(c.contactPhone)], ['Email', c.contactEmail], ['Instagram', c.contactInstagram && `@${c.contactInstagram}`],
    ['Cómo llegó', `${SOURCE_LABEL[c.source]}${c.campaign ? `, campaña «${c.campaign}»` : ''}${c.page ? `, desde ${c.page.startsWith('/') ? c.page : `la página ${c.page}`}` : ''}`], ['Código', c.ref],
  ];

  return (
    <Pantalla volver={{ texto: 'Consultas', ruta: '/panel/consultas/' }} titulo={c.contactName ?? 'Sin nombre'} bajada={`${tipoDeConsulta({ kind: c.kind, type: c.brief.type ?? null })} · llegó ${momento(c.createdAt)}`}>
      {c.suspicious && (
        <div className="nota">
          <p><b>Parece enviada por un robot.</b> Por eso no te avisamos. Leela y decidí.</p>
          <div className="junto"><Boton ocupado={ocupado} onClick={() => void resolver(true)}>Es de verdad</Boton><Boton ocupado={ocupado} onClick={() => void resolver(false)}>Descartarla</Boton></div>
        </div>
      )}
      <section className="seccion">
        <Elegir rotulo="En qué está" valor={elegido ?? c.status} alCambiar={(v) => { if (v === 'descartada') { setMotivo(''); setHoja('no-avanzo'); } else if (v === 'confirmada') setHoja('confirmar'); else void pasarA(v as InquiryStatus); }} opciones={INQUIRY_STATUSES.map((s) => [s, INQUIRY_STATUS_LABEL[s]] as const)} />
        {!hoja && <Falla falla={falla} />}
        {!anonima && (
          <div className="junto">
            <Boton onClick={() => setHoja('presupuesto')}>{c.quoteAmount ? 'Cambiar el presupuesto' : 'Armar presupuesto'}</Boton>
            {c.status !== 'confirmada' && c.status !== 'realizada' && <Boton onClick={() => setHoja('confirmar')}>Confirmar</Boton>}
          </div>
        )}
        {c.quoteAmount !== null && <p><b>{plata(c.quoteAmount, c.quoteCurrency)}</b>{c.quoteDetail && <span className="suave"> · {c.quoteDetail}</span>}{c.quoteValidUntil && <span className="suave"> · {vence(c.quoteValidUntil)}</span>}</p>}
      </section>

      <section className="seccion">
        {c.message && <blockquote className="dicho">{c.message}</blockquote>}
        {anonima && <p className="suave">Los datos de esta persona se borraron.</p>}
        <dl className="datos columnas">{datos.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <div><button type="button" className="texto-boton" onClick={() => setHoja('datos')}>Corregir los datos</button></div>
      </section>

      <section className="seccion">
        <Area rotulo="Tus notas" valor={notas.valor.notes} letras={4000} alCambiar={(notes) => g.cambiar({ notes })} problema={notas.falla?.fields?.notes} ayuda="Solo las ves vos." />
        <Guardado estado={notas.estado} />
      </section>

      {otras.length > 0 && (
        <section className="seccion">
          <h2>Ya había escrito</h2>
          <ul className="filas">{otras.map((o) => <li key={o.id}><FilaDeConsulta consulta={o} /></li>)}</ul>
        </section>
      )}

      <section className="seccion">
        <h2>Historia</h2>
        <ol className="historia">
          {historia.map((h) => <li key={h.id}><span className="chico suave">{momento(h.at)}</span><span>{h.to ? (h.from ? `Pasó a «${INQUIRY_STATUS_LABEL[h.to]}»` : h.to === 'nueva' ? 'Llegó' : 'Se cargó') : 'Nota'}{h.note && <span className="suave">: {h.note}</span>}</span></li>)}
        </ol>
        {!anonima && <div><button type="button" className="texto-boton grave" onClick={() => setHoja('borrar')}>Borrar los datos de esta persona</button></div>}
      </section>

      {canales.length > 0 && (
        <div className="acciones-fijas"><div className={canales.length > 1 ? 'chica-y-grande' : undefined}>
          {[...canales].reverse().map(([texto, url]) => <a key={texto} className={`boton${url === canales[0]![1] ? ' principal' : ''}`} href={url} target={url.startsWith('https') ? '_blank' : undefined} rel="noopener" onClick={contesto}>{texto}</a>)}
        </div></div>
      )}

      {hoja === 'datos' && <EditarDatos c={c} alCerrar={cerrar} />}
      {hoja === 'presupuesto' && <Presupuesto c={c} alCerrar={cerrar} />}
      {hoja === 'confirmar' && <Confirmar c={c} conAgenda={conAgenda} alCerrar={cerrar} />}
      {hoja === 'no-avanzo' && (
        <Hoja titulo="¿Por qué no avanzó?" alCerrar={cerrar}>
          <Una rotulo="Motivo" valor={MOTIVOS.find((m) => m === motivo) ?? null} alCambiar={setMotivo} opciones={MOTIVOS.map((m) => [m, m] as const)} />
          <Area rotulo="O con tus palabras" rows={2} valor={motivo} letras={1000} alCambiar={setMotivo} ayuda="Es opcional. Sirve para entender qué se repite." />
          <Falla falla={falla} />
          <Boton principal entero ocupado={ocupado} onClick={async () => { if (await pasarA('descartada', motivo)) cerrar(); }}>Guardar</Boton>
        </Hoja>
      )}
      {hoja === 'borrar' && (
        <Hoja titulo="Borrar los datos" alCerrar={cerrar}>
          <p>Se borran su nombre, su contacto, sus mensajes y tus notas{otras.length > 0 ? `, también de ${otras.length === 1 ? 'su otra consulta' : `sus otras ${otras.length} consultas`}` : ''}. Si hay un trabajo en la agenda, queda el horario sin su nombre. De la consulta queda solo lo que sirve para contar: el día, el tipo y cómo llegó.</p>
          <p><b>No se puede deshacer.</b> Si te lo pidió ella, la ley te da cinco días hábiles para hacerlo.</p>
          <Identidad boton="Borrar los datos" mientras="Borrando…" grave alEnviar={async (identity) => {
            const r = await accion('consulta.suprimir', { id: c.id, identity });
            if (r.ok) { avisar(r.data.erased === 1 ? 'Se borraron sus datos.' : `Se borraron sus datos de ${r.data.erased} consultas.`); router.push('/panel/consultas/'); router.refresh(); }
            return r;
          }} />
        </Hoja>
      )}
    </Pantalla>
  );
}
