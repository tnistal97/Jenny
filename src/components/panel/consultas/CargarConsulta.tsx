'use client';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { SOURCE_LABEL, type Source, SOURCES } from '@/domain/estados';
import { avisar } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { leerMensaje } from '@/lib/panel/consulta';
import { useEnvio } from '@/lib/panel/envio';
import { Area, Elegir, Interruptor, Texto } from '../campos';
import { Boton, Falla } from '../piezas';

const VACIA = { nombre: '', telefono: '', instagram: '', email: '', fecha: '', lugar: '', origen: '' as Source | '', produccion: false };

export function CargarConsulta() {
  const router = useRouter();
  const [mensaje, setMensaje] = useState('');
  const [datos, setDatos] = useState(VACIA);
  // Lo que escribió ella no se pisa con lo que se lee del mensaje.
  const [propios, setPropios] = useState<ReadonlySet<string>>(new Set());
  const { ocupado, falla, enviar } = useEnvio();
  const campos = falla?.fields ?? {};
  const poner = (c: Partial<typeof VACIA>) => { setDatos((d) => ({ ...d, ...c })); setPropios((p) => new Set([...p, ...Object.keys(c)])); };

  function pegar(texto: string) {
    setMensaje(texto);
    const l = leerMensaje(texto);
    setDatos((d) => ({ ...d, ...(propios.has('nombre') ? {} : { nombre: l.nombre ?? '' }), ...(propios.has('telefono') ? {} : { telefono: l.telefono ?? '' }), ...(propios.has('fecha') ? {} : { fecha: l.fecha ?? '' }) }));
  }
  async function cargar(e: FormEvent) {
    e.preventDefault();
    const r = await enviar(() => accion('consulta.cargar', {
      pasted: mensaje || null, contactName: datos.nombre || null, contactPhone: datos.telefono || null, contactInstagram: datos.instagram || null, contactEmail: datos.email || null,
      eventDate: datos.fecha || null, location: datos.lugar || null, production: datos.produccion, ...(datos.origen ? { source: datos.origen } : {}),
    }));
    if (r?.ok) { avisar('Consulta cargada.'); router.push(`/panel/consultas/${r.data.id}/`); router.refresh(); }
  }
  return (
    <form method="post" onSubmit={cargar} className="grupo">
      <Area rotulo="El mensaje" valor={mensaje} alCambiar={pegar} letras={3000} rows={5} problema={campos.pasted} placeholder="Pegá acá lo que te escribió" ayuda="Si vino desde el sitio trae un código al final: con eso el panel sabe de qué página y de qué anuncio llegó." />
      <Texto rotulo="Nombre" valor={datos.nombre} alCambiar={(nombre) => poner({ nombre })} letras={80} autoComplete="off" autoCapitalize="words" enterKeyHint="next" problema={campos.contactName} />
      <div className="dos">
        <Texto rotulo="WhatsApp" type="tel" inputMode="tel" valor={datos.telefono} alCambiar={(telefono) => poner({ telefono })} autoComplete="off" enterKeyHint="next" problema={campos.contactPhone} />
        <Texto rotulo="Instagram" prefijo="@" valor={datos.instagram} alCambiar={(instagram) => poner({ instagram })} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" problema={campos.contactInstagram} />
      </div>
      <div className="dos">
        <Texto rotulo="Fecha" type="date" valor={datos.fecha} alCambiar={(fecha) => poner({ fecha })} problema={campos.eventDate} />
        <Texto rotulo="Lugar" valor={datos.lugar} alCambiar={(lugar) => poner({ lugar })} letras={120} autoCapitalize="words" problema={campos.location} />
      </div>
      <Interruptor rotulo="Es para una producción" valor={datos.produccion} alCambiar={(produccion) => poner({ produccion })} ayuda="Una marca, una productora, una sesión de fotos." />
      <Texto rotulo="Email" type="email" inputMode="email" valor={datos.email} alCambiar={(email) => poner({ email })} autoComplete="off" autoCapitalize="none" autoCorrect="off" enterKeyHint="done" problema={campos.contactEmail} />
      <Elegir rotulo="Cómo te conoció" valor={datos.origen} alCambiar={(v) => poner({ origen: v as Source | '' })} opciones={[['', 'No sé'], ...SOURCES.map((s) => [s, SOURCE_LABEL[s]] as const)]} />
      <Falla falla={falla} />
      <Boton type="submit" principal entero ocupado={ocupado} mientras="Cargando…">Cargar la consulta</Boton>
    </form>
  );
}
