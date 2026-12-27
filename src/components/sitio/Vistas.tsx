// Cómo mirar los trabajos: enteros, un rasgo de todos o un tipo de trabajo.
import { type Trait, TRAITS } from '@/domain/estados';
import { type Site, TRAIT_KEY } from '@/domain/sitio';
import { notaDe, rasgo as deCerca } from '@/lib/encuadre';
import { conTilde } from '@/lib/letra';
import { Plancha } from './Plancha';

export const NOMBRE: Record<Trait, string> = { ojos: 'Ojos', piel: 'Piel', labios: 'Labios' };
const BAJADA: Record<Trait, string> = {
  ojos: 'Sombra, línea, pestañas y cejas, de cerca.',
  piel: 'Acabado, rubor y luz, con la textura a la vista.',
  labios: 'El borde, el centro y el brillo.',
};

/** `actual`: la clave de la página de categoría en la que se está. En el portfolio, el ancla marca sola la elegida. */
export function Vistas({ site, actual }: { site: Site; actual?: string }) {
  const rasgos = TRAITS.map((r) => { const pagina = site.categories.find((c) => c.key === TRAIT_KEY[r]); return { nombre: NOMBRE[r], href: pagina?.path ?? (actual ? `/portfolio/#${r}` : `#${r}`), key: pagina?.key }; });
  const tipos = site.categories.filter((c) => !TRAITS.some((r) => TRAIT_KEY[r] === c.key)).map((c) => ({ nombre: c.name, href: c.path, key: c.key }));
  return (
    <nav className="vistas" aria-label="Cómo mirarlos">
      <a className="alta" href={actual ? '/portfolio/' : '#enteros'}>Enteros</a>
      {[...rasgos, ...tipos].map((v) => <a key={v.href} className={['alta', conTilde(v.nombre)].filter(Boolean).join(' ')} href={v.href} aria-current={actual && v.key === actual ? 'page' : undefined}>{v.nombre}</a>)}
    </nav>
  );
}

/** El mismo rasgo en todos los trabajos, a la misma distancia. Primero, los trabajos donde ese rasgo es el que manda. */
export function Rasgo({ site, rasgo, suelto = false }: { site: Site; rasgo: Trait; /** En su propia página: ya hay un título. */ suelto?: boolean }) {
  const peso = (t: Site['projects'][number]) => (t.traits[0] === rasgo ? 0 : t.traits.includes(rasgo) ? 1 : 2);
  const piezas = [...site.projects].sort((a, b) => peso(a) - peso(b)).map((t) => {
    const nota = notaDe(t, rasgo);
    // Sin nota no va el resumen: debajo de unos ojos hablaría del labio.
    return { t, v: deCerca(t, rasgo, 1.25, 330), texto: nota?.text, tono: nota?.tone };
  });
  return (
    <section id={rasgo} className={suelto ? 'parte-suelta' : 'vista parte'} aria-labelledby={suelto ? undefined : `${rasgo}-titulo`} aria-label={suelto ? NOMBRE[rasgo] : undefined}>
      {!suelto && <h2 id={`${rasgo}-titulo`} className="oculto">{NOMBRE[rasgo]}</h2>}
      <p className="parte-bajada">{BAJADA[rasgo]}{piezas.some((p) => p.tono) && ' Los colores están medidos en la foto.'}</p>
      <Plancha piezas={piezas} nivel={suelto ? 'h2' : 'h3'} grande />
    </section>
  );
}
