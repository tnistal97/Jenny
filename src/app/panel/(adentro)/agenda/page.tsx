// Agenda: el mes de un vistazo y, abajo, cada día con lo que tiene. Con el módulo apagado, explica cómo prenderla.
import type { Metadata } from 'next';
import Link from 'next/link';
import { BloquearDias, SacarBloqueo } from '@/components/panel/agenda/Bloqueos';
import { Pantalla } from '@/components/panel/Pantalla';
import { BOOKING_STATUS_LABEL } from '@/domain/estados';
import { addDays, addMonths, daysOfMonth, formatMonth, minuteToTime, monthOf, today, toLocal, weekday } from '@/lib/fechas';
import { leerAjustes, pedirCarga } from '@/lib/panel/lectura';
import { diaCompleto, mayuscula } from '@/lib/panel/palabras';
import { bookingTimes, readAgenda } from '@/server/agenda';
import { requireAdmin } from '@/server/auth';

export const metadata: Metadata = { title: 'Agenda' };

const mesCorto = (mes: string) => mayuscula(formatMonth(mes).slice(0, 3));

export default async function Agenda({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await requireAdmin({ duena: true });
  await pedirCarga();
  const volver = { texto: 'Más', ruta: '/panel/mas/' };
  if (!(await leerAjustes()).modulos.agenda) {
    return (
      <Pantalla titulo="Agenda" volver={volver}>
        <div className="vacio">
          <p>Está apagada. Sirve para anotar los trabajos confirmados y los tentativos, y para no confirmar dos a la vez. Si ya te organizás con el calendario del iPhone, no hace falta.</p>
          <Link className="boton" href="/panel/mas/ajustes/modulos/">Prenderla en Ajustes</Link>
        </div>
      </Pantalla>
    );
  }
  const hoy = today();
  const { mes: pedido = '' } = await searchParams;
  const mes = /^20\d{2}-(0[1-9]|1[0-2])$/.test(pedido) ? pedido : monthOf(hoy);
  const dias = daysOfMonth(mes);
  const { bookings, blocks } = await readAgenda(dias[0]!, dias.at(-1)!);
  // Cada cosa aparece en todos los días que toca: una fiesta que termina a las 2 y unas vacaciones de una semana.
  const trabajos = bookings.map((b) => ({ ...b, ...bookingTimes(b) }));
  const bloqueos = blocks.map((b) => { const fin = toLocal(new Date(b.endsAt.getTime() - 1)); return { id: b.id, motivo: b.reason, desde: toLocal(b.startsAt), hasta: fin }; });
  const delDia = (d: string) => ({ trabajos: trabajos.filter((b) => b.date === d), bloqueos: bloqueos.filter((b) => b.desde.date <= d && b.hasta.date >= d) });
  const conAlgo = dias.filter((d) => { const x = delDia(d); return x.trabajos.length > 0 || x.bloqueos.some((b) => b.desde.date === d || d === dias[0]); });
  return (
    <Pantalla titulo="Agenda" volver={volver} alLado={<Link className="boton principal" href="/panel/agenda/nuevo/">Anotar</Link>}>
      <nav className="extremos mes" aria-label="Mes">
        <Link className="boton" href={`/panel/agenda/?mes=${addMonths(mes, -1)}`} scroll={false}><span aria-hidden="true">{mesCorto(addMonths(mes, -1))}</span><span className="oculto">Ir a {formatMonth(addMonths(mes, -1))}</span></Link>
        <h2 aria-live="polite">{mayuscula(formatMonth(mes))}</h2>
        <Link className="boton" href={`/panel/agenda/?mes=${addMonths(mes, 1)}`} scroll={false}><span aria-hidden="true">{mesCorto(addMonths(mes, 1))}</span><span className="oculto">Ir a {formatMonth(addMonths(mes, 1))}</span></Link>
      </nav>
      <div className="calendario">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i} aria-hidden="true">{d}</span>)}
        <ul>
          {dias.map((d, i) => {
            const x = delDia(d);
            const firmes = x.trabajos.filter((b) => b.status === 'confirmada' || b.status === 'realizada').length;
            const opciones = x.trabajos.filter((b) => b.status === 'tentativa').length;
            const bloqueado = x.bloqueos.length > 0;
            const dicho = [firmes && `${firmes} ${firmes === 1 ? 'confirmado' : 'confirmados'}`, opciones && `${opciones} ${opciones === 1 ? 'tentativo' : 'tentativos'}`, bloqueado && 'no disponible'].filter(Boolean).join(', ');
            return (
              <li key={d} style={i === 0 ? { gridColumnStart: ((weekday(d) + 6) % 7) + 1 } : undefined}>
                <Link href={dicho ? `#dia-${d}` : `/panel/agenda/nuevo/?dia=${d}`} data-hoy={d === hoy ? '' : undefined} data-estado={bloqueado ? 'bloqueado' : firmes ? 'firme' : opciones ? 'opcion' : undefined} aria-label={`${mayuscula(diaCompleto(d))}${d === hoy ? ', hoy' : ''}: ${dicho || 'libre, anotar algo'}`}>{Number(d.slice(8))}</Link>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="referencias chico suave"><span data-estado="firme">Confirmado</span> <span data-estado="opcion">Tentativo</span> <span data-estado="bloqueado">No disponible</span></p>
      {conAlgo.length === 0 ? <div className="vacio"><p>Acá van tus trabajos confirmados y los tentativos. Este mes no tiene nada: tocá un día para anotar.</p></div> : (
        <ol className="dias">
          {conAlgo.map((d) => {
            const x = delDia(d);
            return (
              <li key={d} id={`dia-${d}`}>
                <h3>{mayuscula(diaCompleto(d))}{d === hoy && <span className="suave"> · hoy</span>}</h3>
                <ul className="filas">
                  {x.trabajos.map((b) => (
                    <li key={b.id}><Link className="fila" href={`/panel/agenda/${b.id}/`}><span className="cuerpo">
                      <b>{b.title}</b>
                      <span>{minuteToTime(b.from)} a {minuteToTime(b.to)}{b.endDate !== b.date && ' del día siguiente'}{b.location && ` · ${b.location}`}</span>
                      <span className="estado">{BOOKING_STATUS_LABEL[b.status]}</span>
                    </span></Link></li>
                  ))}
                  {x.bloqueos.map((b) => (
                    <li key={b.id} className="fila"><span className="cuerpo">
                      <b>No disponible</b>
                      <span>{[b.motivo, b.hasta.date !== b.desde.date ? `del ${diaCompleto(b.desde.date)} al ${diaCompleto(b.hasta.date)}` : b.desde.minute === 0 && b.hasta.minute >= 1439 ? 'todo el día' : `de ${minuteToTime(b.desde.minute)} a ${minuteToTime(b.hasta.minute + 1)}`].filter(Boolean).join(' · ')}</span>
                    </span><SacarBloqueo id={b.id} fecha={b.desde.date} hasta={b.hasta.date} motivo={b.motivo} /></li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      )}
      <div className="pie-de-lista"><BloquearDias desde={mes === monthOf(hoy) ? addDays(hoy, 1) : dias[0]!} /></div>
    </Pantalla>
  );
}
