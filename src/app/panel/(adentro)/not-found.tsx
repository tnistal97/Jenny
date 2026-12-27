import Link from 'next/link';
import { Pantalla } from '@/components/panel/Pantalla';

export default function NoEsta() {
  return (
    <Pantalla titulo="Eso ya no está">
      <div className="vacio">
        <p>Puede que se haya borrado o que el enlace esté incompleto.</p>
        <Link className="boton principal" href="/panel/">Ir al inicio</Link>
      </div>
    </Pantalla>
  );
}
