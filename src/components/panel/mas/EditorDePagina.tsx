'use client';
// Los textos y las fotos de una página fija. El formulario sale de la lista de campos de src/domain/paginas.ts:
// si se suma un campo ahí, aparece acá.
import Link from 'next/link';
import type { PhotoRef } from '@/domain/contenido';
import { PAGES, type PageField, type PageKey } from '@/domain/paginas';
import { type Abierto, useDocumento } from '@/lib/panel/documento';
import type { Falta, FotoParaElegir } from '@/lib/panel/fotos';
import { Area } from '../campos';
import { Buscadores } from '../editor/Buscadores';
import { DE_UNA_FOTO, MarcoDeEditor } from '../editor/Marco';
import { Plegable } from '../editor/Plegable';
import { SelectorDeFoto } from '../fotos/SelectorDeFoto';

export function EditorDePagina({ clave, abierto, fotos }: { clave: PageKey; abierto: Abierto<'pagina'>; fotos: FotoParaElegir[] }) {
  const e = useDocumento(abierto);
  const { borrador, cambiar, campos, info } = e;
  const pagina = PAGES[clave];
  const escribir = (id: string, v: string) => cambiar((p) => ({ ...p, fields: { ...p.fields, [id]: v } }));
  const elegir = (id: string, v: PhotoRef | null) => cambiar((p) => ({ ...p, photos: { ...p.photos, [id]: v } }));
  const faltan = info.faltan.map((texto): Falta => {
    const campo = pagina.fields.find((f) => texto.includes(`«${f.label}»`)) ?? pagina.fields.find((f) => f.kind === 'foto' && borrador.photos[f.id]);
    return { texto: DE_UNA_FOTO.test(texto) ? texto.replace(/^(A la|La) foto \d+/, (_, a: string) => (a === 'La' ? 'Una foto de esta página' : 'A una foto de esta página')) : texto, ir: `campo-${campo?.id ?? pagina.fields[0]!.id}` };
  });

  const dibujar = (f: PageField) => {
    const valor = borrador.fields[f.id] ?? '';
    const largo = f.max && valor.trim().length > f.max ? `Es largo: hasta ${f.max} letras.` : undefined;
    const problema = campos[`fields.${f.id}`] ?? largo;
    if (f.kind === 'foto') return <SelectorDeFoto rotulo={f.label} ayuda={f.help} valor={borrador.photos[f.id] ?? null} alCambiar={(v) => elegir(f.id, v)} fotos={fotos} soloFirmes={clave === 'inicio' && f.id.startsWith('portada')} />;
    if (f.kind === 'texto') return <Area rotulo={f.label} ayuda={[f.help, 'Un renglón en blanco separa los párrafos.'].filter(Boolean).join(' ')} valor={valor} letras={f.max} rows={5} alCambiar={(v) => escribir(f.id, v)} problema={problema} />;
    return <Area unRenglon rotulo={f.label} ayuda={f.help} valor={valor} letras={f.max} alCambiar={(v) => escribir(f.id, v)} problema={problema} autoCapitalize="sentences" />;
  };
  return (
    <MarcoDeEditor e={e} titulo={pagina.label} pagina={() => pagina.path} faltan={faltan} fija>
      <section className="seccion"><p className="parrafo suave">{pagina.purpose}{clave === 'preguntas' && <> Las preguntas y sus respuestas están en <Link className="enlinea" href="/panel/mas/preguntas/">Más → Preguntas</Link>.</>}</p></section>
      <section className="seccion">{pagina.fields.map((f) => <div key={f.id} id={`campo-${f.id}`}>{dibujar(f)}</div>)}</section>
      {!pagina.parte && <section className="seccion mas-datos"><h2 className="oculto">Más</h2><div>
        <Plegable titulo="Cómo se ve en Google" resumen={borrador.seo.index ? 'Puede aparecer' : 'No aparece'}>
          <Buscadores seo={borrador.seo} alCambiar={(seo) => cambiar({ seo })} campos={campos} ayudaDeIndex="También tiene que estar prendido para todo el sitio, en Ajustes." />
        </Plegable>
      </div></section>}
    </MarcoDeEditor>
  );
}
