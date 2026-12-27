import type { Metadata } from 'next';
import Link from 'next/link';
import { Salir } from '@/components/panel/mas/Salir';
import { Pantalla } from '@/components/panel/Pantalla';
import { hayContenido, leerAjustes } from '@/lib/panel/lectura';
import { requireAdmin } from '@/server/auth';

export const metadata: Metadata = { title: 'Más' };

type Entrada = [texto: string, ruta: string, detalle: string];

export default async function Mas() {
  const { user } = await requireAdmin();
  const duena = user.role === 'duena';
  const listo = await hayContenido();
  const { modulos } = await leerAjustes();
  const apagado = (si: boolean, texto: string) => (si ? texto : `${texto} Está apagado.`);
  const grupos: Array<[string, Entrada[]]> = [
    ...(listo ? [] : [['Para empezar', [['Carga inicial', '/panel/carga/', 'Pasa al panel las fotos y los textos ya preparados.']]] as [string, Entrada[]]]),
    ['El sitio', [
      ['Fotos', '/panel/fotos/', 'Permisos, descripciones y «Retirar ya».'],
      ['Textos', '/panel/mas/textos/', 'Lo que dice cada página.'],
      ['Servicios', '/panel/mas/servicios/', 'Maquillaje, peinado y cejas.'],
      ['Preguntas', '/panel/mas/preguntas/', 'Lo que siempre te preguntan.'],
      ['Categorías', '/panel/mas/categorias/', 'Cómo se agrupan los trabajos.'],
      ['Instagram', '/panel/mas/instagram/', apagado(modulos.instagram, 'Publicaciones elegidas por vos.')],
      ['Testimonios', '/panel/mas/testimonios/', apagado(modulos.testimonios, 'Lo que dijeron, con su permiso.')],
    ]],
    ...(duena && modulos.agenda ? [['Tu trabajo', [['Agenda', '/panel/agenda/', 'Trabajos confirmados y tentativos.']]] as [string, Entrada[]]] : []),
    ['El panel', [
      ['Ajustes', '/panel/mas/ajustes/', 'WhatsApp, zona, qué está prendido y Google.'],
      ...(duena ? [['Avisos en este celular', '/panel/mas/avisos/', 'Que te avise cuando llega una consulta.'] as Entrada] : []),
      ['Seguridad', '/panel/mas/seguridad/', duena ? 'Contraseña, códigos, sesiones y quién puede entrar.' : 'Contraseña, códigos y sesiones.'],
      ['Copias', '/panel/mas/copias/', duena ? 'Bajar el contenido o las consultas.' : 'Bajar el contenido.'],
    ]],
  ];
  return (
    <Pantalla titulo="Más">
      {grupos.map(([titulo, entradas]) => (
        <section key={titulo} className="seccion">
          <h2>{titulo}</h2>
          <ul className="filas">
            {entradas.filter(([, ruta]) => listo || /carga|seguridad|avisos/.test(ruta)).map(([texto, ruta, detalle]) => <li key={ruta}><Link className="fila" href={ruta}><span className="cuerpo"><b>{texto}</b><span>{detalle}</span></span></Link></li>)}
          </ul>
        </section>
      ))}
      <section className="seccion">
        <p className="chico suave">Entraste como {user.name} ({user.email}).</p>
        <div className="junto"><Salir /><a className="texto-boton" href="/" target="_blank" rel="noopener">Ver el sitio</a></div>
      </section>
    </Pantalla>
  );
}
