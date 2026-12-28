// Lo que rodea a todas las pantallas del panel. No es un control de acceso: cada página hace el suyo con
// requireAdmin(). Acá la sesión solo decide qué se dibuja.
import { Avisos } from '@/components/panel/marco/Avisos';
import { Menu } from '@/components/panel/marco/Menu';
import { Vigia } from '@/components/panel/marco/Vigia';
import { contarNuevas, hayContenido } from '@/lib/panel/lectura';
import { getSession } from '@/server/auth';

export default async function Adentro({ children }: { children: React.ReactNode }) {
  const sesion = await getSession();
  if (!sesion) return children;
  const duena = sesion.user.role === 'duena';
  return (
    <div className="marco">
      <a className="saltar" href="#menu">Ir al menú</a>
      <Vigia />
      {children}
      <Menu duena={duena} nuevas={duena ? await contarNuevas() : 0} nombre={sesion.user.name} vacio={!(await hayContenido())} />
      <Avisos />
    </div>
  );
}
