import type { Site } from '@/domain/sitio';
import { parrafos } from './navegacion';

export function Preguntas({ site, de }: { site: Site; de?: Site['faqs'][number]['scope'] }) {
  const lista = site.faqs.filter((p) => !de || p.scope === de);
  if (lista.length === 0) return null;
  return (
    <section className="seccion crema" aria-labelledby="preguntas">
      <div className="ancho preguntas">
        <h2 id="preguntas">{site.pages.preguntas.fields.titulo || 'Preguntas'}</h2>
        <div>{lista.map((p) => <details key={p.id} name="preguntas"><summary>{p.question}</summary>{parrafos(p.answer).map((t) => <p key={t}>{t}</p>)}</details>)}</div>
      </div>
    </section>
  );
}
