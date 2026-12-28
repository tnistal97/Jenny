import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { FilaDeConsulta } from '@/components/panel/consultas/FilaDeConsulta';
import { Pantalla } from '@/components/panel/Pantalla';
import { requireAdmin } from '@/server/auth';
import { INQUIRY_VIEWS, type InquiryView, listInquiries } from '@/server/consultas';

export const metadata: Metadata = { title: 'Consultas' };

const NOMBRE: Record<InquiryView, string> = { abiertas: 'Abiertas', confirmadas: 'Confirmadas', cerradas: 'Cerradas', sospechosas: 'Sospechosas' };
const VACIA: Record<InquiryView, string> = {
  abiertas: 'No hay ninguna esperando respuesta. Las que te llegan por Instagram o por WhatsApp las podés cargar acá, así no se pierde ninguna.',
  confirmadas: 'Todavía no confirmaste ninguna. Cuando cierres un trabajo, tocá «Confirmar» en su consulta.',
  cerradas: 'Acá quedan las que se hicieron y las que no avanzaron.',
  sospechosas: 'Nada raro por ahora. Acá aparecen las que parecen enviadas por un robot, para que las mires antes de descartarlas.',
};

export default async function Consultas({ searchParams }: { searchParams: Promise<{ ver?: string; q?: string; pagina?: string }> }) {
  await requireAdmin({ duena: true });
  const { ver, q = '', pagina = '1' } = await searchParams;
  const vista = INQUIRY_VIEWS.find((v) => v === ver) ?? 'abiertas';
  const n = Math.max(1, Number.parseInt(pagina, 10) || 1);
  const buscando = q.trim() !== '';
  const { items, more, counts } = await listInquiries({ view: vista, q, page: n });
  const ir = (cambio: Record<string, string>) => `/panel/consultas/?${new URLSearchParams({ ...(buscando ? { q } : vista === 'abiertas' ? {} : { ver: vista }), ...cambio })}`;
  return (
    <Pantalla titulo="Consultas" alLado={<Link className="boton" href="/panel/consultas/nueva/">Cargar una</Link>}>
      <Form action="/panel/consultas/" className="herramientas" role="search">
        <input className="entrada" type="search" name="q" defaultValue={q} key={q} placeholder="Nombre, teléfono o lugar" aria-label="Buscar en todas las consultas" enterKeyHint="search" autoCapitalize="none" autoCorrect="off" />
        <button className="boton">Buscar</button>
      </Form>
      {buscando ? (
        <p className="extremos resultado"><span>{items.length === 0 ? 'Nada' : items.length === 1 && n === 1 ? 'Una consulta' : 'Consultas'} con «{q.trim()}»</span><Link className="texto-boton" href="/panel/consultas/">Ver todas</Link></p>
      ) : (
        <nav className="pestanas" aria-label="Qué consultas ver">
          {INQUIRY_VIEWS.filter((v) => v !== 'sospechosas' || counts.sospechosas > 0 || vista === v).map((v) => (
            <Link key={v} href={v === 'abiertas' ? '/panel/consultas/' : `/panel/consultas/?ver=${v}`} aria-current={vista === v ? 'page' : undefined} scroll={false}>{NOMBRE[v]} <span className="cifra suave">{counts[v]}</span></Link>
          ))}
        </nav>
      )}
      {items.length === 0 ? (
        <div className="vacio">
          <p>{buscando ? 'Probá con otra parte del nombre, o con las últimas cifras del teléfono.' : n > 1 ? 'No hay más.' : VACIA[vista]}</p>
          {!buscando && vista === 'abiertas' && <Link className="boton principal" href="/panel/consultas/nueva/">Cargar una consulta</Link>}
        </div>
      ) : <ul className="filas sin-tope">{items.map((c) => <li key={c.id}><FilaDeConsulta consulta={c} /></li>)}</ul>}
      {(more || n > 1) && (
        <nav className="extremos paginas" aria-label="Páginas">
          {n > 1 ? <Link className="texto-boton" href={ir({ pagina: String(n - 1) })}>Más nuevas</Link> : <span />}
          {more && <Link className="texto-boton" href={ir({ pagina: String(n + 1) })}>Más viejas</Link>}
        </nav>
      )}
    </Pantalla>
  );
}
