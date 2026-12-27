import type { Site } from '@/domain/sitio';
import { Titulo } from './Letra';
import { parrafos } from './navegacion';

export function Preguntas({ site, de }: { site: Site; de?: Site['faqs'][number]['scope'] }) {
  const lista = site.faqs.filter((p) => !de || p.scope === de);
  if (lista.length === 0) return null;
  return (
    <section className="preguntas" aria-labelledby="preguntas">
      <Titulo nivel="h2" id="preguntas" texto={site.pages.preguntas.fields.titulo || 'Preguntas'} />
      <div>{lista.map((p) => <details key={p.id} name="preguntas"><summary><span>{p.question}</span></summary>{parrafos(p.answer).map((t) => <p key={t}>{t}</p>)}</details>)}</div>
    </section>
  );
}
