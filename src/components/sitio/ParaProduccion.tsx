// La otra puerta: marcas y equipos. Muestra qué se pide antes de entrar, como los casilleros de la hoja.
import { conTilde } from '@/lib/letra';
import { Titulo } from './Letra';

const PIDE = ['Tipo de producción', 'Qué necesitás', 'Fecha', 'Tu nombre', 'Email o WhatsApp'];
export function ParaProduccion({ titulo, texto, accion, pie }: { titulo: string; texto: string | undefined; accion: string; pie?: string }) {
  return (
    <section className="para-produccion" aria-labelledby="para-produccion">
      <div className="produccion-fila">
        <Titulo nivel="h2" id="para-produccion" texto={titulo} />
        <div className="produccion-texto">
          {texto && <p className="bajada">{texto}</p>}
          <a className={['boton', 'alta', conTilde(accion)].filter(Boolean).join(' ')} href="/producciones/#pedido">{accion}</a>
        </div>
      </div>
      <p className="oculto">Lo que se pide:</p>
      <ul className="casilleros">{PIDE.map((x) => <li key={x}>{x}</li>)}</ul>
      {pie && <p className="menor">{pie}</p>}
    </section>
  );
}
