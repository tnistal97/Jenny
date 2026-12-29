'use client';
// Los formularios de lo que no es un trabajo ni una página: servicios, preguntas, categorías, testimonios e
// Instagram. Todos se guardan solos y se publican igual.
import type { Service } from '@/domain/contenido';
import { CRAFTS, type Craft } from '@/domain/estados';
import { type Abierto, useDocumento } from '@/lib/panel/documento';
import type { Falta, FotoParaElegir } from '@/lib/panel/fotos';
import { leerImporte } from '@/lib/panel/consulta';
import { OFICIO } from '@/lib/panel/palabras';
import type { Editable } from '@/lib/panel/tipos';
import { avisarConDeshacer } from '@/lib/panel/avisos';
import { useState } from 'react';
import { Area, Elegir, Fichas, Interruptor, Opciones, Texto } from '../campos';
import { Buscadores, Direccion } from '../editor/Buscadores';
import { DE_UNA_FOTO, MarcoDeEditor } from '../editor/Marco';
import { Plegable } from '../editor/Plegable';
import { SelectorDeFoto } from '../fotos/SelectorDeFoto';
import { Boton } from '../piezas';

/** Una foto de estos formularios es una sola: no hace falta numerarla. */
const enLugar = (faltan: string[], ir: string, foto = ir): Falta[] => faltan.map((t) => (DE_UNA_FOTO.test(t) ? { texto: t.replace(/ foto \d+/, ' foto'), ir: foto } : { texto: t, ir }));
interface Con<K extends Editable> { abierto: Abierto<K> }

export function EditorDePregunta({ abierto }: Con<'pregunta'>) {
  const e = useDocumento(abierto);
  const { borrador: b, cambiar, campos, info } = e;
  return (
    <MarcoDeEditor e={e} titulo={b.question.trim() || 'Pregunta'} pagina={() => (b.scope === 'producciones' ? '/producciones/' : '/servicios/#preguntas')} faltan={enLugar(info.faltan, 'pregunta')}>
      <section className="seccion" id="pregunta">
        <Area rotulo="Pregunta" rows={2} valor={b.question} letras={140} alCambiar={(question) => cambiar({ question })} problema={campos.question} ayuda="Como te la hacen: «¿Venís a domicilio?»." />
        <Area rotulo="Respuesta" rows={5} valor={b.answer} letras={700} alCambiar={(answer) => cambiar({ answer })} problema={campos.answer} ayuda="Corta y directa. Solo lo que puedas sostener siempre." />
        <Opciones rotulo="Para quién" valor={b.scope} alCambiar={(scope) => cambiar({ scope })} opciones={[['general', 'Para todas'], ['clientas', 'Clientas particulares'], ['producciones', 'Marcas y producciones']]} />
      </section>
    </MarcoDeEditor>
  );
}

export function EditorDeCategoria({ abierto, trabajos }: Con<'categoria'> & { trabajos: number }) {
  const e = useDocumento(abierto);
  const { borrador: b, cambiar, campos, info, doc } = e;
  return (
    <MarcoDeEditor e={e} titulo={b.name.trim() || 'Categoría'} pagina={() => '/portfolio/'} faltan={enLugar(info.faltan, 'nombre')}>
      <section className="seccion" id="nombre">
        <Texto rotulo="Nombre" valor={b.name} letras={40} alCambiar={(name) => cambiar({ name })} problema={campos.name} autoCapitalize="sentences" />
        <Area rotulo="Descripción" rows={2} valor={b.description} letras={200} alCambiar={(description) => cambiar({ description })} problema={campos.description} />
        <Area rotulo="Qué tiene que cumplir un trabajo para entrar" rows={2} valor={b.rule} letras={200} alCambiar={(rule) => cambiar({ rule })} problema={campos.rule} ayuda="Es una ayuda para vos: aparece al elegir la categoría de un trabajo." />
        <p className="chico suave">{trabajos === 0 ? 'Todavía no tiene trabajos.' : trabajos === 1 ? 'Tiene un trabajo.' : `Tiene ${trabajos} trabajos.`} Los filtros del portfolio aparecen solos cuando hay doce trabajos publicados y dos grupos de cuatro.</p>
        <Direccion id={doc.id} base="/portfolio/" clave={info.key} publicado={info.publicado} alCambiar={(key) => doc.info.poner((x) => ({ ...x, key }))} />
      </section>
    </MarcoDeEditor>
  );
}

export function EditorDeTestimonio({ abierto }: Con<'testimonio'>) {
  const e = useDocumento(abierto);
  const { borrador: b, cambiar, campos, info } = e;
  return (
    <MarcoDeEditor e={e} titulo={b.author.trim() || 'Testimonio'} pagina={() => '/'} faltan={enLugar(info.faltan, 'testimonio').map((f) => ({ ...f, ir: /permiso/.test(f.texto) ? 'permiso' : f.ir }))}>
      <section className="seccion" id="testimonio">
        <Area rotulo="Qué dijo" rows={5} valor={b.text} letras={600} alCambiar={(text) => cambiar({ text })} problema={campos.text} ayuda="Con sus palabras, tal cual." />
        <Texto rotulo="Quién" valor={b.author} letras={80} alCambiar={(author) => cambiar({ author })} problema={campos.author} autoComplete="off" autoCapitalize="words" ayuda="Como quiera aparecer: el nombre solo, las iniciales." />
        <Texto rotulo="Detalle" valor={b.role} letras={80} alCambiar={(role) => cambiar({ role })} problema={campos.role} placeholder="Civil en Caballito" autoCapitalize="sentences" />
        <Texto rotulo="Cuándo" type="month" valor={b.month ?? ''} alCambiar={(v) => cambiar({ month: v || null })} problema={campos.month} />
      </section>
      <section className="seccion" id="permiso">
        <header><h2>Permiso</h2><p className="chico suave parrafo">Un comentario público en Instagram no es un permiso para usarlo en tu sitio. Preguntale.</p></header>
        <Interruptor rotulo="Me dijo que sí a publicarlo" valor={b.authorized} alCambiar={(authorized) => cambiar({ authorized })} />
        <Area rotulo="Por dónde y cuándo te dijo que sí" rows={2} valor={b.permissionNote} letras={300} alCambiar={(permissionNote) => cambiar({ permissionNote })} problema={campos.permissionNote} placeholder="Por WhatsApp, el 27 de diciembre" ayuda="Queda solo acá." />
      </section>
    </MarcoDeEditor>
  );
}

export function EditorDePublicacion({ abierto, fotos }: Con<'publicacion'> & { fotos: FotoParaElegir[] }) {
  const e = useDocumento(abierto);
  const { borrador: b, cambiar, campos, info } = e;
  return (
    <MarcoDeEditor e={e} titulo={b.caption.trim() || 'Publicación'} pagina={() => '/'} faltan={enLugar(info.faltan, 'enlace', 'tapa').map((f) => (/tapa/.test(f.texto) ? { ...f, ir: 'tapa' } : f))}>
      <section className="seccion" id="enlace">
        <Texto rotulo="Enlace" type="url" inputMode="url" valor={b.url ?? ''} alCambiar={(v) => cambiar({ url: v.trim() || null })} problema={campos.url} autoCapitalize="none" autoCorrect="off" placeholder="https://www.instagram.com/p/…" ayuda="En Instagram: los tres puntos, «Copiar enlace»." />
        <Opciones rotulo="Qué es" valor={b.format} alCambiar={(format) => cambiar({ format })} opciones={[['foto', 'Una foto'], ['carrusel', 'Un carrusel'], ['reel', 'Un reel']]} />
        <Area unRenglon rotulo="Texto" valor={b.caption} letras={140} alCambiar={(caption) => cambiar({ caption })} problema={campos.caption} autoCapitalize="sentences" ayuda="Una línea que cuente qué se ve." />
        <Texto rotulo="Fecha" type="date" valor={b.date ?? ''} alCambiar={(v) => cambiar({ date: v || null })} problema={campos.date} />
      </section>
      <section className="seccion" id="tapa">
        <SelectorDeFoto rotulo="Foto de tapa" valor={b.photo} alCambiar={(photo) => cambiar({ photo })} fotos={fotos} ayuda="Se ve en tu sitio y lleva a Instagram. No se conecta con tu cuenta: la elegís vos." />
      </section>
    </MarcoDeEditor>
  );
}

type Bloque = Service['blocks'][number];
export function EditorDeServicio({ abierto, fotos, trabajos }: Con<'servicio'> & { fotos: FotoParaElegir[]; trabajos: Array<{ key: string; title: string; crafts: Craft[] }> }) {
  const e = useDocumento(abierto);
  const { borrador: b, cambiar, campos, info, doc } = e;
  const [escrito, setEscrito] = useState('');
  const importe = leerImporte(escrito);
  const noSeEntiende = escrito.trim() !== '' && importe === null;
  // Se ve como ella lo escribe, mientras diga lo mismo que está guardado.
  const precio = noSeEntiende || (importe !== null && Math.round(importe) === b.priceFrom) ? escrito : b.priceFrom ? new Intl.NumberFormat('es-AR').format(b.priceFrom) : '';
  const propios = b.projects.length ? b.projects.length : trabajos.filter((t) => b.craft && t.crafts.includes(b.craft)).length;
  const bloque = (i: number, c: Partial<Bloque>) => cambiar({ blocks: b.blocks.map((x, n) => (n === i ? { ...x, ...c } : x)) });
  const mover = (i: number, a: number) => { const l = [...b.blocks]; const [x] = l.splice(i, 1); l.splice(a, 0, x!); cambiar({ blocks: l }); };
  return (
    <MarcoDeEditor e={e} titulo={b.name.trim() || 'Servicio'} pagina={(clave) => (propios >= 3 ? `/${clave}/` : '/servicios/')} faltan={enLugar(info.faltan, 'servicio', 'foto')}>
      <section className="seccion" id="servicio">
        <p className="nota">{propios >= 3 ? `Tiene su propia página, porque ${propios} trabajos lo respaldan.` : `Es un párrafo en Servicios. Va a tener su propia página cuando haya tres trabajos publicados que lo muestren: hoy ${propios === 0 ? 'no hay ninguno' : propios === 1 ? 'hay uno' : 'hay dos'}.`}</p>
        <Texto rotulo="Nombre" valor={b.name} letras={40} alCambiar={(name) => cambiar({ name })} problema={campos.name} autoCapitalize="sentences" />
        <Elegir rotulo="Oficio" valor={b.craft ?? ''} alCambiar={(v) => cambiar({ craft: (v || null) as Craft | null })} opciones={[['', 'Ninguno en particular'], ...CRAFTS.map((c) => [c, OFICIO[c]] as const)]} ayuda="Con esto se eligen solos los trabajos que se muestran." />
        <Area unRenglon rotulo="Título" valor={b.heading} letras={90} alCambiar={(heading) => cambiar({ heading })} problema={campos.heading} autoCapitalize="sentences" ayuda="Con la ciudad: es lo que lee Google." />
        <Area rotulo="Texto debajo del nombre" rows={3} valor={b.lead} letras={320} alCambiar={(lead) => cambiar({ lead })} problema={campos.lead} />
      </section>
      <section className="seccion">
        <h2>Valor</h2>
        <Area rotulo="De qué depende" rows={2} valor={b.priceText} letras={300} alCambiar={(priceText) => cambiar({ priceText })} problema={campos.priceText} />
        <div className="dos">
          <Texto rotulo="Desde (opcional)" prefijo="$" inputMode="numeric" valor={precio} alCambiar={(v) => { setEscrito(v); const n = leerImporte(v); if (n !== null || v.trim() === '') cambiar({ priceFrom: n === null ? null : Math.round(n) }); }} problema={campos.priceFrom ?? (noSeEntiende ? 'No se entiende: escribilo con números, 80.000.' : undefined)} placeholder="80.000" />
          <Texto rotulo="Actualizado en" type="month" valor={b.priceUpdated ?? ''} alCambiar={(v) => cambiar({ priceUpdated: v || null })} problema={campos.priceUpdated} />
        </div>
        <p className="chico suave">Si ponés un valor, la gente lo ve. Un valor viejo trae malentendidos: actualizalo o dejalo vacío.</p>
      </section>
      <section className="seccion" id="foto">
        <SelectorDeFoto rotulo="Foto" valor={b.photo} alCambiar={(photo) => cambiar({ photo })} fotos={fotos} />
      </section>
      <section className="seccion mas-datos"><h2 className="oculto">Más</h2><div>
        <Plegable titulo="Textos de la página" resumen={b.blocks.length ? b.blocks.map((x) => x.title || 'Sin título').join(', ') : 'Cómo consultar, qué llevar'}>
          {b.blocks.map((x, i) => (
            <fieldset key={i} className="grupo bloque">
              <legend>Texto {i + 1}</legend>
              <Area unRenglon rotulo="Título" valor={x.title} letras={80} alCambiar={(title) => bloque(i, { title })} problema={campos[`blocks.${i}.title`]} autoCapitalize="sentences" />
              <Area rotulo="Texto" rows={4} valor={x.text} letras={900} alCambiar={(text) => bloque(i, { text })} problema={campos[`blocks.${i}.text`]} />
              <div className="junto">
                <Boton disabled={i === 0} onClick={() => mover(i, i - 1)}>Subir</Boton>
                <Boton disabled={i === b.blocks.length - 1} onClick={() => mover(i, i + 1)}>Bajar</Boton>
                <button type="button" className="texto-boton" onClick={() => { const antes = b.blocks; cambiar({ blocks: b.blocks.filter((_, n) => n !== i) }); avisarConDeshacer('Sacaste el texto.', () => cambiar({ blocks: antes })); }}>Sacar</button>
              </div>
            </fieldset>
          ))}
          <div><Boton disabled={b.blocks.length >= 8} onClick={() => cambiar({ blocks: [...b.blocks, { title: '', text: '' }] })}>Sumar un texto</Boton></div>
        </Plegable>
        <Plegable titulo="Trabajos que se muestran" resumen={b.projects.length ? `${b.projects.length} elegidos por vos` : 'Los que tienen este oficio'}>
          {trabajos.length === 0 ? <p className="suave">Todavía no hay trabajos publicados.</p> : <Fichas rotulo="Elegí cuáles" valores={b.projects} alCambiar={(projects) => cambiar({ projects })} opciones={trabajos.map((t) => [t.key, t.title] as const)} max={12} ayuda="Si no elegís ninguno, van todos los que tengan este oficio." />}
        </Plegable>
        <Plegable titulo="Mensaje de WhatsApp" resumen={b.whatsapp.trim() ? 'Escrito' : 'El de siempre'}>
          <Area rotulo="Lo que escribe la clienta al tocar el botón" rows={3} valor={b.whatsapp} letras={300} alCambiar={(whatsapp) => cambiar({ whatsapp })} problema={campos.whatsapp} ayuda="Dejá al final el paréntesis con «web»: con eso el panel reconoce de qué página vino." />
        </Plegable>
        <Plegable titulo="Menú, Google y dirección" resumen={[b.inMenu ? 'En el menú' : 'Fuera del menú', b.seo.index ? 'puede aparecer en Google' : 'no aparece en Google'].join(' · ')}>
          <Interruptor rotulo="Mostrarlo en el menú" valor={b.inMenu} alCambiar={(inMenu) => cambiar({ inMenu })} ayuda="En el menú del celular y al pie de cada página. Aparece cuando el servicio tiene página propia: con tres trabajos publicados que lo muestren." />
          <Buscadores seo={b.seo} alCambiar={(seo) => cambiar({ seo })} campos={campos} />
          <Direccion id={doc.id} base="/" clave={info.key} publicado={info.publicado} alCambiar={(key) => doc.info.poner((x) => ({ ...x, key }))} />
        </Plegable>
      </div></section>
    </MarcoDeEditor>
  );
}
