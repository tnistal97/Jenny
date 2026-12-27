// Lo que dijeron personas que aceptaron que se publique. Sin estrellas ni puntajes.
import type { Site } from '@/domain/sitio';
import { formatMonth } from '@/lib/fechas';

export function Testimonios({ site }: { site: Site }) {
  if (site.testimonials.length === 0) return null;
  return (
    <section className="testimonios" aria-labelledby="testimonios">
      <h2 id="testimonios" className="subtitulo alta">Quienes trabajaron con ella</h2>
      <ul>{site.testimonials.map((t) => <li key={t.id}><figure><blockquote><p>{t.text}</p></blockquote><figcaption>{t.author}{t.role && `, ${t.role}`}{t.month && ` · ${formatMonth(t.month)}`}</figcaption></figure></li>)}</ul>
    </section>
  );
}
