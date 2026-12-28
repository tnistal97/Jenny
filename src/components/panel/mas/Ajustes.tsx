'use client';
// Los ajustes no tienen borrador: se ven en el sitio apenas se guardan. Por eso lo dicen arriba de cada uno.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DAY_PART_LABEL, DAY_PARTS } from '@/domain/agenda';
import { normalizePhone } from '@/domain/consultas';
import type { Settings, SettingsKey } from '@/domain/contenido';
import { fail } from '@/domain/resultado';
import { accion } from '@/lib/panel/cliente';
import { telefonoLindo } from '@/lib/panel/consulta';
import { useGuardador } from '@/lib/panel/guardador';
import { mayuscula } from '@/lib/panel/palabras';
import { Area, Elegir, Fichas, Interruptor, Texto } from '../campos';
import { Guardado } from '../editor/Guardado';
import { Pantalla } from '../Pantalla';
import { Boton } from '../piezas';

const VOLVER = { texto: 'Ajustes', ruta: '/panel/mas/ajustes/' };
interface Reglas<K extends SettingsKey> { frenar?: (v: Settings[K]) => ReturnType<typeof fail> | null; /** De como se escribe a como se guarda. */ preparar?: (v: Settings[K]) => Settings[K] }
function useAjuste<K extends SettingsKey>(clave: K, inicial: Settings[K], { frenar, preparar = (v) => v }: Reglas<K> = {}) {
  const router = useRouter();
  const [foto, g] = useGuardador<Settings[K], unknown>(`ajuste:${clave}`, {
    inicial, frenar, guardar: (values, alCerrar) => accion('ajustes.guardar', { key: clave, values: preparar(values) as Record<string, unknown> }, { alCerrar }),
    // El menú y Inicio dependen de algunos: que se enteren.
    alGuardar: () => router.refresh(),
  });
  /** Un interruptor se aplica en el momento: no hay nada que terminar de escribir. */
  const ya = (c: Partial<Settings[K]>) => { g.cambiar(c); void g.guardarYa(); };
  return { v: foto.valor, cambiar: g.cambiar, ya, campos: foto.falla?.fields ?? {}, arriba: <Guardado estado={foto.estado} /> };
}

export function Contacto({ inicial }: { inicial: Settings['contacto'] }) {
  // En el campo se ve y se escribe como siempre, «11 2233-4455»; al guardarlo va con el formato de WhatsApp.
  const { v, cambiar, ya, campos, arriba } = useAjuste('contacto', { ...inicial, whatsapp: inicial.whatsapp && telefonoLindo(inicial.whatsapp) }, {
    frenar: (x) => (x.whatsapp && !normalizePhone(x.whatsapp) ? fail('validacion', 'Revisá el número.', { whatsapp: 'Escribilo con el código de área: 11 2233 4455.' }) : null),
    preparar: (x) => ({ ...x, whatsapp: normalizePhone(x.whatsapp) }),
  });
  const numero = normalizePhone(v.whatsapp);
  const red = (i: number, c: Partial<(typeof v.links)[number]>) => cambiar({ links: v.links.map((x, n) => (n === i ? { ...x, ...c } : x)) });
  return (
    <Pantalla titulo="Contacto" volver={VOLVER} arriba={arriba} bajada="Lo que cambies acá se ve en el sitio en el momento.">
      <section className="seccion" id="whatsapp">
        <Texto rotulo="WhatsApp" type="tel" inputMode="tel" autoComplete="tel" valor={v.whatsapp ?? ''} alCambiar={(x) => cambiar({ whatsapp: x.trim() ? x : null })} problema={campos.whatsapp} placeholder="11 2233 4455" ayuda="Es el número que abre cada botón del sitio. Sin él, la gente ve un formulario." />
        {numero && <div><a className="boton" href={`https://wa.me/${numero}`} target="_blank" rel="noopener">Probar que abre tu chat</a></div>}
      </section>
      <section className="seccion">
        <Texto rotulo="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" valor={v.email ?? ''} alCambiar={(email) => cambiar({ email: email.trim() || null })} problema={campos.email} />
        <Interruptor rotulo="Mostrarlo en Producciones" valor={v.emailVisible} alCambiar={(emailVisible) => ya({ emailVisible })} ayuda="Las agencias y las productoras contratan por mail." />
      </section>
      <section className="seccion">
        <Texto rotulo="Instagram" prefijo="@" valor={v.instagram ?? ''} alCambiar={(x) => cambiar({ instagram: x.replace(/^@/, '').trim() || null })} problema={campos.instagram} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        <Texto rotulo="TikTok" prefijo="@" valor={v.tiktok ?? ''} alCambiar={(x) => cambiar({ tiktok: x.replace(/^@/, '').trim() || null })} problema={campos.tiktok} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        {v.links.map((l, i) => (
          <div key={i} className="grupo">
            <div className="dos">
              <Texto rotulo="Otra red" valor={l.label} letras={30} alCambiar={(label) => red(i, { label })} problema={campos[`links.${i}.label`]} placeholder="Pinterest" />
              <Texto rotulo="Enlace" type="url" inputMode="url" valor={l.url ?? ''} alCambiar={(url) => red(i, { url: url.trim() || null })} problema={campos[`links.${i}.url`]} autoCapitalize="none" autoCorrect="off" placeholder="https://…" />
            </div>
            <div><button type="button" className="texto-boton" onClick={() => cambiar({ links: v.links.filter((_, n) => n !== i) })}>Sacar</button></div>
          </div>
        ))}
        {v.links.length < 6 && <div><Boton onClick={() => cambiar({ links: [...v.links, { label: '', url: null }] })}>Sumar otra red</Boton></div>}
      </section>
      <section className="seccion">
        <Texto rotulo="En cuánto contestás" valor={v.responseTime ?? ''} letras={60} alCambiar={(x) => cambiar({ responseTime: x || null })} problema={campos.responseTime} placeholder="en el día" ayuda="Una promesa publicada obliga: ponelo solo si siempre lo cumplís. Vacío, no se dice nada." />
      </section>
    </Pantalla>
  );
}

export function Zona({ inicial }: { inicial: Settings['zona'] }) {
  const { v, cambiar, campos, arriba } = useAjuste('zona', inicial);
  return (
    <Pantalla titulo="Zona" volver={VOLVER} arriba={arriba} bajada="Lo que cambies acá se ve en el sitio en el momento.">
      <section className="seccion">
        <Texto rotulo="Ciudad" valor={v.city} letras={60} alCambiar={(city) => cambiar({ city })} problema={campos.city} autoCapitalize="words" />
        <Texto rotulo="Barrio" valor={v.neighborhood ?? ''} letras={60} alCambiar={(x) => cambiar({ neighborhood: x || null })} problema={campos.neighborhood} autoCapitalize="words" ayuda="Vacío, el sitio dice solo la ciudad." />
        <Area unRenglon rotulo="Cómo atendés" valor={v.mode ?? ''} letras={160} alCambiar={(x) => cambiar({ mode: x || null })} problema={campos.mode} placeholder="En su estudio, con turno" autoCapitalize="sentences" />
        <Texto rotulo="Dirección" valor={v.address ?? ''} letras={160} alCambiar={(x) => cambiar({ address: x || null })} problema={campos.address} autoComplete="off" ayuda="Solo si recibís en un lugar propio y querés que cualquiera la vea. Si es tu casa, mejor dejala vacía y pasala por WhatsApp." />
      </section>
    </Pantalla>
  );
}

export function Modulos({ inicial }: { inicial: Settings['modulos'] }) {
  const { v, ya, arriba } = useAjuste('modulos', inicial);
  return (
    <Pantalla titulo="Qué está prendido" volver={VOLVER} arriba={arriba} bajada="Apagar algo lo saca del sitio, pero no borra lo que cargaste.">
      <section className="seccion">
        <Interruptor rotulo="Testimonios" valor={v.testimonios} alCambiar={(testimonios) => ya({ testimonios })} ayuda="Los publicados se ven en el sitio." />
        <Interruptor rotulo="Instagram" valor={v.instagram} alCambiar={(instagram) => ya({ instagram })} ayuda="Las publicaciones que elegiste, con enlace a tu cuenta." />
      </section>
      <section className="seccion">
        <Interruptor rotulo="Agenda" valor={v.agenda} alCambiar={(agenda) => ya({ agenda, ...(agenda ? {} : { calendarioPublico: false }) })} ayuda="Trabajos confirmados y tentativos. La ves solo vos: aparece en Más." />
        <Interruptor rotulo="Calendario en el sitio" valor={v.calendarioPublico} disabled={!v.agenda} alCambiar={(calendarioPublico) => ya({ calendarioPublico })}
          ayuda={v.agenda ? 'Muestra qué días se pueden consultar, sin decir con quién ni dónde trabajás. Pensalo: uno vacío resta y uno lleno le cuenta tu agenda a cualquiera.' : 'Primero prendé la agenda.'} />
        {v.calendarioPublico && <p><Link className="texto-boton" href="/panel/mas/ajustes/calendario/">Qué días trabajás</Link></p>}
      </section>
    </Pantalla>
  );
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export function Calendario({ inicial }: { inicial: Settings['calendario'] }) {
  const { v, cambiar, campos, arriba } = useAjuste('calendario', inicial);
  const numero = (x: string) => Number.parseInt(x, 10) || 0;
  return (
    <Pantalla titulo="Calendario en el sitio" volver={{ texto: 'Qué está prendido', ruta: '/panel/mas/ajustes/modulos/' }} arriba={arriba} bajada="Marcá cuándo trabajás. Lo que tengas confirmado en la agenda se descuenta solo.">
      <section className="seccion">
        {/* La semana empieza el lunes, como en cualquier calendario de acá. */}
        {[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <Fichas key={d} rotulo={mayuscula(DIAS[d]!)} valores={v.week[d] ?? []} alCambiar={(partes) => cambiar({ week: v.week.map((x, n) => (n === d ? partes : x)) })} opciones={DAY_PARTS.map((p) => [p, mayuscula(DAY_PART_LABEL[p])] as const)} />
        ))}
      </section>
      <section className="seccion">
        <div className="dos">
          <Texto rotulo="Días de anticipación" inputMode="numeric" valor={String(v.minNoticeDays)} alCambiar={(x) => cambiar({ minNoticeDays: numero(x) })} problema={campos.minNoticeDays} />
          <Texto rotulo="Meses que se muestran" inputMode="numeric" valor={String(v.monthsAhead)} alCambiar={(x) => cambiar({ monthsAhead: numero(x) })} problema={campos.monthsAhead} />
        </div>
        <Elegir rotulo="Cuánto lugar libre hace falta para ofrecer un turno" valor={String(v.minFreeMinutes)} alCambiar={(x) => cambiar({ minFreeMinutes: Number(x) })} opciones={[60, 90, 120, 180, 240, 300, 360].map((m) => [String(m), m % 60 ? `${Math.floor(m / 60)} hora y media` : m === 60 ? '1 hora' : `${m / 60} horas`] as const)} />
      </section>
    </Pantalla>
  );
}

export function Medicion({ inicial }: { inicial: Settings['medicion'] }) {
  const { v, cambiar, campos, arriba } = useAjuste('medicion', inicial);
  const codigo = (k: keyof typeof v) => ({ valor: v[k] ?? '', alCambiar: (x: string) => cambiar({ [k]: x.trim() || null }), problema: campos[k], autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false, autoComplete: 'off' }) as const;
  return (
    <Pantalla titulo="Estadísticas de Google" volver={VOLVER} arriba={arriba} bajada="Los códigos de Google. Vacíos, el sitio no carga nada de Google.">
      <section className="seccion">
        <p className="parrafo suave">Con un código cargado, Google pone sus propias cookies en el teléfono de quien visita el sitio. La página de Privacidad lo dice sola desde ese momento.</p>
        <Texto rotulo="Google Analytics" {...codigo('ga4Id')} placeholder="G-XXXXXXXXXX" />
        <Texto rotulo="Google Ads" {...codigo('googleAdsId')} placeholder="AW-123456789" />
        <Texto rotulo="Conversión: pedido enviado" {...codigo('googleAdsLeadLabel')} ayuda="Google Ads da un código por cada conversión. Va lo que aparece después de la barra." />
        <Texto rotulo="Conversión: consulta por WhatsApp" {...codigo('googleAdsWhatsappLabel')} ayuda="Cuenta a quien completó la consulta y abrió el chat, no cada toque en un botón." />
        <Texto rotulo="Search Console" {...codigo('searchConsole')} ayuda="El código para comprobar que el sitio es tuyo." />
      </section>
    </Pantalla>
  );
}

export function Sitio({ inicial }: { inicial: Settings['sitio'] }) {
  const { v, cambiar, ya, campos, arriba } = useAjuste('sitio', inicial);
  return (
    <Pantalla titulo="Google y aviso" volver={VOLVER} arriba={arriba} bajada="Lo que cambies acá se ve en el sitio en el momento.">
      <section className="seccion">
        <Interruptor rotulo="El sitio puede aparecer en Google" valor={v.indexable} alCambiar={(indexable) => ya({ indexable })} ayuda={v.indexable ? 'Prendido. Google tarda entre unos días y unas semanas en mostrarlo.' : 'Apagado: el sitio les pide a los buscadores que no lo muestren. Prendelo cuando esté listo.'} />
      </section>
      <section className="seccion">
        <Area unRenglon rotulo="Aviso arriba de todo" valor={v.notice ?? ''} letras={140} alCambiar={(x) => cambiar({ notice: x || null })} problema={campos.notice} placeholder="Tomo trabajos para marzo" autoCapitalize="sentences" ayuda="Una línea, para algo que cambia: vacaciones, fechas abiertas. Vacío, no aparece." />
      </section>
    </Pantalla>
  );
}
