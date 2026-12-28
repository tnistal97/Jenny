// Con quiénes trabajó: sale de los créditos verificados de los trabajos publicados, nunca de una lista escrita aparte. Quien
// posa no es una colaboración y no se nombra acá. Con menos de tres no aparece.
import { isPosing, plainRole, type SiteProject } from '@/domain/sitio';

const MINIMO = 3;
const RUBROS: Array<[string, RegExp]> = [
  ['Marcas y medios', /marca|medio|revista|cliente|agencia/], ['Fotografía y video', /foto|video|filma|camara/], ['Peinado', /pelo|peina|hair/],
  ['Estilismo y producción', /estilis|styling|vestuario|producc|direcc|arte/],
];
/** Para quién fue un trabajo: la marca o el medio, recién cuando su crédito está verificado. */
export const paraQuien = (t: Pick<SiteProject, 'credits'>): string | undefined => t.credits.find((c) => RUBROS[0]![1].test(c.role))?.name;

export function colaboraciones(trabajos: readonly SiteProject[]) {
  const grupos = RUBROS.map(([rubro]) => {
    const quienes = new Map<string, string>();
    for (const t of trabajos) for (const c of t.credits) if (!isPosing(c.role) && RUBROS.find(([, x]) => x.test(plainRole(c.role)))?.[0] === rubro && !quienes.has(c.name)) quienes.set(c.name, t.path);
    return { rubro, quienes: [...quienes] };
  }).filter((g) => g.quienes.length > 0);
  return grupos.reduce((n, g) => n + g.quienes.length, 0) >= MINIMO ? grupos : [];
}

export function Colaboraciones({ trabajos }: { trabajos: readonly SiteProject[] }) {
  const grupos = colaboraciones(trabajos);
  if (grupos.length === 0) return null;
  return (
    <section className="colaboraciones" aria-labelledby="colaboraciones">
      <h2 id="colaboraciones" className="subtitulo alta con-tilde">Con quiénes trabajó</h2>
      <dl>{grupos.map((g) => <div key={g.rubro}><dt>{g.rubro}</dt><dd>{g.quienes.map(([n, href], i) => <span key={n}>{i > 0 && ' '}<a className="alta" href={href}>{n}</a></span>)}</dd></div>)}</dl>
    </section>
  );
}
