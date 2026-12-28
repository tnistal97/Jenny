// Quién hizo qué. Solo aparece quien confirmó su crédito. Lo que se aclara siempre va con las palabras que escribió Jenny.
// El rojo es uno solo en todo el sitio: el nombre de Jenny.
import { disclaimerOf, hairBy, hairIsCredited, type SiteProject } from '@/domain/sitio';

const OFICIO = { makeup: 'maquillaje', hair: 'peinado', brows: 'cejas' } as const;
type Trabajo = Pick<SiteProject, 'credits' | 'disclaimer' | 'crafts'>;
/** «Maquillaje», «Maquillaje y cejas»: lo que hizo Jenny, en castellano. */
export function oficioDe(t: Pick<SiteProject, 'crafts'> | undefined): string {
  const lista = (t?.crafts ?? []).map((c) => OFICIO[c]);
  const linea = lista.length > 1 ? `${lista.slice(0, -1).join(', ')} y ${lista.at(-1)}` : (lista[0] ?? 'maquillaje');
  return linea[0]!.toUpperCase() + linea.slice(1);
}
/** En la lista de créditos, el nombre de quien peinó ya está al lado: la aclaración sobraría. */
const aclaracion = (t: Trabajo) => (hairIsCredited(t) ? null : t.disclaimer);

/** `breve`: en las listas van Jenny y quien peinó. El resto del equipo está en la ficha. */
export function Creditos({ t, breve = false }: { t: Trabajo; breve?: boolean }) {
  const peinado = hairBy(t);
  const otros = breve ? t.credits.filter((c) => c.name === peinado).slice(0, 1) : t.credits;
  return (
    <dl className={breve ? 'creditos creditos-breves' : 'creditos'}>
      <div><dt>{oficioDe(t)}</dt><dd className="alta de-jenny">Jenny Rojas</dd></div>
      {otros.map((c) => <div key={c.role + c.name}><dt>{c.role}</dt><dd className="alta">{c.account && !breve ? <a href={`https://www.instagram.com/${c.account}/`}>{c.name}</a> : c.name}</dd></div>)}
      {aclaracion(t) && <div><dt className="oculto">Aclaración</dt><dd className="aclaracion">{aclaracion(t)}</dd></div>}
    </dl>
  );
}
/** El pie de una foto que va suelta, fuera de su trabajo. */
export const PieDeFoto = ({ t }: { t: Trabajo }) => <>{oficioDe(t)}: Jenny Rojas.{t.disclaimer && ` ${disclaimerOf(t)}`}</>;
