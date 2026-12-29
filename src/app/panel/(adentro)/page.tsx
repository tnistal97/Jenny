// Inicio: qué necesita atención hoy, de lo más urgente a lo que puede esperar.
import type { Metadata } from 'next';
import Link from 'next/link';
import { ElegirFotos } from '@/components/panel/fotos/ElegirFotos';
import { PublicarTodos } from '@/components/panel/inicio/PublicarTodos';
import { FilaDeConsulta } from '@/components/panel/consultas/FilaDeConsulta';
import { Pantalla } from '@/components/panel/Pantalla';
import { BOOKING_STATUS_LABEL, SOURCE_LABEL } from '@/domain/estados';
import { formatDay, today } from '@/lib/fechas';
import { hayContenido, leerInicio } from '@/lib/panel/lectura';
import { diaCompleto, mayuscula, momento, plural, vence } from '@/lib/panel/palabras';
import { TIPOS, type Editable } from '@/lib/panel/tipos';
import { requireAdmin } from '@/server/auth';
import { avisosDelServidor } from '@/server/estado-del-servidor';

export const metadata: Metadata = { title: 'Inicio' };

export default async function Inicio() {
  const { user } = await requireAdmin();
  const duena = user.role === 'duena';
  const hoy = mayuscula(formatDay(today()));
  const saludo = `Hola, ${user.name.split(' ')[0]}`;

  if (!(await hayContenido())) {
    return (
      <Pantalla titulo={saludo} bajada={hoy}>
        <section className="seccion">
          <header>
            <h2>Primero, la carga inicial</h2>
            <p className="parrafo">El panel está vacío. Pasemos las fotos y los textos que el equipo ya preparó: lleva unos minutos y se hace una sola vez.</p>
          </header>
          <Link className="boton principal entero" href="/panel/carga/">Empezar la carga</Link>
        </section>
      </Pantalla>
    );
  }

  const servidor = await avisosDelServidor();
  const { nuevas, bloqueadas, pedir, plazo, sinPublicar, faltantes, agenda, resumen } = await leerInicio(duena);
  const nada = servidor.length === 0 && nuevas.length === 0 && bloqueadas.length === 0 && pedir === 0 && !plazo && sinPublicar.length === 0 && faltantes.length === 0;
  const { events } = resumen;
  const contactos: Array<[string, number, string?]> = [
    ['Abrieron WhatsApp', events.whatsapp_click ?? 0, 'Tocaron el botón y se abrió el chat. No sabemos si escribieron.'],
    ['Empezaron el pedido', events.formulario_inicio ?? 0],
    ['Enviaron el pedido', events.consulta_enviada ?? 0],
    ['Abrieron tu Instagram', events.instagram_click ?? 0],
    ...(events.tiktok_click ? [['Abrieron tu TikTok', events.tiktok_click] as [string, number]] : []),
    ...(events.email_click ? [['Tocaron tu email', events.email_click] as [string, number]] : []),
    ...(duena ? [['Consultas guardadas', resumen.inquiries, 'Las que entraron por el sitio y las que cargaste a mano.'] as [string, number, string]] : []),
  ];

  return (
    <Pantalla titulo={saludo} bajada={hoy}>
      {nada && (
        <section className="seccion">
          <p className="parrafo">No hay nada pendiente. ¿Publicamos un trabajo?</p>
          <div><ElegirFotos className="boton principal archivo">Elegir fotos</ElegirFotos></div>
        </section>
      )}

      {servidor.length > 0 && (
        <section className="seccion">
          <header><h2>El servidor</h2>{duena && <p className="parrafo suave">No es algo que puedas arreglar desde acá: mostráselo a quien mantiene el sitio.</p>}</header>
          <ul className="filas">{servidor.map((a) => <li key={a.titulo}><div className="fila"><span className="cuerpo"><b>{a.titulo}</b><span>{a.detalle}</span></span></div></li>)}</ul>
        </section>
      )}

      {nuevas.length > 0 && (
        <section className="seccion">
          <header className="extremos"><h2>{nuevas.length === 1 ? 'Una consulta nueva' : `${nuevas.length} consultas nuevas`}</h2>{nuevas.length > 4 && <Link className="texto-boton" href="/panel/consultas/">Ver todas</Link>}</header>
          <ul className="filas">{nuevas.slice(0, 4).map((c) => <li key={c.id}><FilaDeConsulta consulta={c} sinEstado /></li>)}</ul>
        </section>
      )}

      {(bloqueadas.length > 0 || pedir > 0 || plazo) && (
        <section className="seccion">
          <header><h2>Permisos de fotos</h2></header>
          <ul className="filas">
            {bloqueadas.length > 0 && (
              <li><Link className="fila" href="/panel/fotos/?ver=faltan"><span className="cuerpo">
                <b>{bloqueadas.length === 1 ? 'Una foto no se puede mostrar' : `${bloqueadas.length} fotos no se pueden mostrar`}</b>
                <span>{bloqueadas.length === 1 ? 'Está en un trabajo o en una página, y le falta algo.' : 'Están en un trabajo o en una página, y les falta algo.'}</span>
              </span></Link></li>
            )}
            {pedir > 0 && (
              <li><Link className="fila" href="/panel/fotos/?ver=pedir"><span className="cuerpo">
                <b>{pedir === 1 ? 'A una foto le falta el permiso escrito' : `A ${pedir} fotos les falta el permiso escrito`}</b>
                <span>Se ven en el sitio, como en tu primera web. Pedilo a quien aparece y a quien la sacó, y anotalo.</span>
              </span></Link></li>
            )}
            {plazo && (
              <li><Link className="fila" href="/panel/fotos/?ver=plazo"><span className="cuerpo">
                <b>{plazo.fotos === 1 ? 'Una foto se ve por un plazo' : `${plazo.fotos} fotos se ven por un plazo`}</b>
                <span>{mayuscula(vence(plazo.hasta))}, el {diaCompleto(plazo.hasta)}. Después desaparecen solas del sitio, salvo que cargues el permiso.</span>
              </span></Link></li>
            )}
          </ul>
        </section>
      )}

      {sinPublicar.length > 0 && (
        <section className="seccion">
          <header><h2>Sin publicar</h2></header>
          <ul className="filas">
            {sinPublicar.slice(0, 6).map((d) => (
              <li key={d.id}><Link className="fila" href={d.ruta}><span className="cuerpo">
                <b>{d.nombre}</b>
                <span>{d.nuevo ? 'Borrador' : 'Cambios que todavía no se ven'}{d.tipo === 'proyecto' ? '' : ` · ${TIPOS[d.tipo as Editable].muchos}`} · {momento(d.cuando)}</span>
              </span></Link></li>
            ))}
          </ul>
          <PublicarTodos ids={sinPublicar.filter((d) => !d.nuevo).map((d) => d.id)} />
        </section>
      )}

      {faltantes.length > 0 && (
        <section className="seccion">
          <header><h2>Para que el sitio quede listo</h2></header>
          <ul className="filas">
            {faltantes.map((f) => { const cuerpo = <span className="cuerpo"><b>{f.titulo}</b><span>{f.detalle}</span></span>; return <li key={f.titulo}>{f.ruta ? <Link className="fila" href={f.ruta}>{cuerpo}</Link> : <div className="fila">{cuerpo}</div>}</li>; })}
          </ul>
        </section>
      )}

      {agenda && (
        <section className="seccion">
          <header className="extremos"><h2>Próximos trabajos</h2><Link className="texto-boton" href="/panel/agenda/">Agenda</Link></header>
          {agenda.length === 0 ? <p className="suave">Nada en las próximas tres semanas.</p> : (
            <ul className="filas">{agenda.map((b) => <li key={b.id}><Link className="fila" href={`/panel/agenda/${b.id}/`}><span className="cuerpo"><b>{b.titulo}</b><span>{mayuscula(diaCompleto(b.dia))} · {BOOKING_STATUS_LABEL[b.estado]}</span></span></Link></li>)}</ul>
          )}
        </section>
      )}

      <section className="seccion">
        <header><h2>Últimos 30 días</h2></header>
        {contactos.every(([, n]) => n === 0) ? <p className="suave parrafo">Todavía no hubo movimiento. Acá vas a ver cuántas personas abrieron WhatsApp, cuántas mandaron un pedido y desde qué página.</p> : (
          <dl className="numeros">
            {contactos.map(([que, n, nota]) => <div key={que}><dt>{que}{nota && <small>{nota}</small>}</dt><dd>{n}</dd></div>)}
          </dl>
        )}
        {resumen.bySource.length > 0 && <p className="chico suave">WhatsApp, según de dónde venían: {resumen.bySource.map((o) => `${SOURCE_LABEL[o.source]} ${o.count}`).join(' · ')}.</p>}
        {resumen.byPath.length > 0 && <p className="chico suave">Las páginas desde donde más lo abrieron: {resumen.byPath.slice(0, 4).map((p) => `${p.path} (${plural(p.count, 'vez', 'veces')})`).join(', ')}.</p>}
      </section>
    </Pantalla>
  );
}
