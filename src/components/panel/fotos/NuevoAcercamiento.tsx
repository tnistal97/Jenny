'use client';
import { useState } from 'react';
import { accion } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import type { Foto } from '@/lib/panel/fotos';
import { Texto } from '../campos';
import { Hoja } from '../Hoja';
import { Boton, Falla } from '../piezas';
import { Zona } from './Zona';

const NOMBRES = ['Ojos', 'Cejas', 'Piel', 'Labios', 'Rostro'];
const aClave = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28);

/** Un acercamiento es un recorte de la misma foto: el servidor lo saca del original, sin agrandarlo. */
export function NuevoAcercamiento({ foto, alCerrar, alCrear }: { foto: Foto; alCerrar: () => void; alCrear: (vista: string) => void }) {
  const entera = foto.views.find((v) => v.id === 'completa')!;
  const [zona, setZona] = useState({ x: 0.25, y: 0.2, width: 0.5, height: 0.35 });
  const [nombre, setNombre] = useState('');
  const [alt, setAlt] = useState('');
  const [problema, setProblema] = useState<string>();
  const { ocupado, falla, enviar } = useEnvio();
  const pixeles = Math.round(zona.width * (foto.width ?? entera.width));

  async function crear() {
    const base = aClave(nombre);
    if (!base) { setProblema('Ponele un nombre: Ojos, Labios.'); return; }
    const usadas = new Set(foto.views.map((v) => v.id));
    let id = `detalle-${base}`;
    for (let n = 2; usadas.has(id); n++) id = `detalle-${base}-${n}`;
    const r = await enviar(() => accion('foto.preparar', { id: foto.id, view: { id, name: nombre.trim(), alt: alt.trim() || `${nombre.trim()}, de cerca. ${foto.alt ?? ''}`.trim().slice(0, 300), crop: zona } }, { espera: 90_000 }));
    if (r?.ok) alCrear(id);
  }
  return (
    <Hoja titulo="Nuevo acercamiento" alCerrar={alCerrar}>
      <p className="chico suave">Marcá la zona arrastrando el dedo sobre la foto. Después la podés correr desde el medio o ajustar desde las esquinas.</p>
      <Zona src={entera.src} ancho={entera.width} alto={entera.height} alt={foto.alt ?? 'La foto entera'} zona={zona} alCambiar={setZona} />
      <p className={`chico ${pixeles < 500 ? 'falta' : 'suave'}`} role="status">{pixeles < 500 ? `Son ${pixeles} píxeles de ancho: se va a ver borroso si se muestra grande. Elegí una zona más amplia.` : `${pixeles} píxeles de ancho: se va a ver nítido.`}</p>
      <div className="campo">
        <span className="rotulo" id="que-se-ve">Qué se ve</span>
        <div className="fichas" role="group" aria-labelledby="que-se-ve">{NOMBRES.map((n) => <button key={n} type="button" className="ficha" aria-pressed={nombre === n} onClick={() => { setNombre(n); setProblema(undefined); }}>{n}</button>)}</div>
      </div>
      <Texto rotulo="Nombre" valor={nombre} alCambiar={(v) => { setNombre(v); setProblema(undefined); }} letras={60} problema={problema} autoCapitalize="sentences" />
      <Texto rotulo="Descripción para quien no puede verla" valor={alt} alCambiar={setAlt} letras={300} placeholder={nombre ? `${nombre}, de cerca` : undefined} />
      <Falla falla={falla} />
      <Boton principal entero ocupado={ocupado} mientras="Preparando… tarda unos segundos" onClick={() => void crear()}>Crear el acercamiento</Boton>
    </Hoja>
  );
}
