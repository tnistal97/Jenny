import type { Metadata } from 'next';
import { CambiarContrasena, NuevosCodigos, Personas, Sesiones } from '@/components/panel/mas/Seguridad';
import { Pantalla } from '@/components/panel/Pantalla';
import { momento } from '@/lib/panel/palabras';
import { listSessions, requireAdmin } from '@/server/auth';
import { type AdminUserSummary, getSecondFactorStatus, listUsers } from '@/server/usuarios';

export const metadata: Metadata = { title: 'Seguridad' };

const estadoDe = (p: AdminUserSummary) =>
  p.disabled ? 'sin acceso' : !p.hasPassword ? (p.pendingInvite ? 'todavía no usó su enlace' : 'su enlace venció') : !p.secondFactor ? 'falta que active el código' : p.lastLoginAt ? `entró ${momento(p.lastLoginAt)}` : 'todavía no entró';

export default async function Seguridad() {
  const sesion = await requireAdmin();
  const { user } = sesion;
  const { enabledAt, recoveryLeft } = await getSecondFactorStatus(user.id);
  const sesiones = await listSessions(sesion);
  const personas = user.role === 'duena' ? await listUsers() : null;
  return (
    <Pantalla titulo="Seguridad" volver={{ texto: 'Más', ruta: '/panel/mas/' }}>
      <section className="seccion">
        <h2>Contraseña</h2>
        <div><CambiarContrasena email={user.email} /></div>
      </section>
      <section className="seccion">
        <header>
          <h2>Código del teléfono</h2>
          <p className="parrafo suave chico">Activado{enabledAt && ` ${momento(enabledAt)}`}. {recoveryLeft === 0 ? 'No te queda ningún código de recuperación.' : recoveryLeft === 1 ? 'Te queda un código de recuperación.' : `Te quedan ${recoveryLeft} códigos de recuperación.`}</p>
        </header>
        <div><NuevosCodigos quedan={recoveryLeft} /></div>
        <p className="chico suave parrafo">Si cambiás de teléfono, los códigos viajan con Contraseñas. Si lo perdés, entrá con uno de recuperación o pedile a quien mantiene el sitio que te lo vuelva a activar.</p>
      </section>
      <section className="seccion">
        <header><h2>Dónde está abierto tu panel</h2><p className="chico suave parrafo">Si no reconocés alguno, cerralo y cambiá la contraseña.</p></header>
        <Sesiones sesiones={sesiones.map((s) => ({ id: s.id, device: s.device, cuando: momento(s.lastSeenAt), current: s.current }))} />
      </section>
      {personas && (
        <section className="seccion">
          <h2>Quién puede entrar</h2>
          <Personas personas={personas.map((p) => ({ id: p.id, name: p.name, email: p.email, role: p.role, estado: p.id === user.id ? 'estás adentro' : estadoDe(p), deshabilitada: p.disabled, esYo: p.id === user.id }))} />
        </section>
      )}
    </Pantalla>
  );
}
