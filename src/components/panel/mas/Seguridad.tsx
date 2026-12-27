'use client';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import type { AdminRole } from '@/domain/estados';
import { whatsappUrl } from '@/domain/mensajes';
import { avisar, avisarConDeshacer } from '@/lib/panel/avisos';
import { accion } from '@/lib/panel/cliente';
import { useEnvio } from '@/lib/panel/envio';
import { Contrasena, Opciones, Texto } from '../campos';
import { Hoja } from '../Hoja';
import { Identidad } from '../Identidad';
import { CodigosDeRecuperacion } from '../ingreso/CodigosDeRecuperacion';
import { Boton, copiar, Falla } from '../piezas';

export function CambiarContrasena({ email }: { email: string }) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(false);
  const { ocupado, falla, enviar } = useEnvio();
  async function cambiar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const r = await enviar(() => accion('acceso.contrasena', { current: String(d.get('current') ?? ''), next: String(d.get('next') ?? '') }));
    if (r?.ok) { setAbierta(false); avisar('Contraseña cambiada. Se cerraron tus otras sesiones.'); router.refresh(); }
  }
  return (
    <>
      <Boton onClick={() => setAbierta(true)}>Cambiar la contraseña</Boton>
      {abierta && (
        <Hoja titulo="Cambiar la contraseña" alCerrar={() => setAbierta(false)}>
          <form method="post" onSubmit={cambiar}>
            <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
            <Contrasena rotulo="La de ahora" name="current" autoComplete="current-password" problema={falla?.fields?.current} />
            <Contrasena rotulo="La nueva" name="next" autoComplete="new-password" minLength={12} {...{ passwordrules: 'minlength: 12; maxlength: 200;' }} problema={falla?.fields?.next} ayuda="Al menos 12 caracteres. Una frase de tres o cuatro palabras funciona muy bien." />
            {!falla?.fields && <Falla falla={falla} />}
            <Boton type="submit" principal entero ocupado={ocupado} mientras="Cambiando…">Cambiar</Boton>
          </form>
        </Hoja>
      )}
    </>
  );
}

export function NuevosCodigos({ quedan }: { quedan: number }) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(false);
  const [codigos, setCodigos] = useState<string[] | null>(null);
  return (
    <>
      <Boton onClick={() => { setCodigos(null); setAbierta(true); }}>Generar códigos nuevos</Boton>
      {abierta && (
        <Hoja titulo={codigos ? 'Guardá estos ocho códigos' : 'Códigos nuevos'} alCerrar={() => { setAbierta(false); router.refresh(); }}>
          {codigos ? <><p>Cada uno te deja entrar una vez si perdés el teléfono. No los vas a volver a ver.</p><CodigosDeRecuperacion codigos={codigos} /></> : (
            <Identidad boton="Generar los códigos" mientras="Generando…" alEnviar={async (d) => { const r = await accion('acceso.codigo.recuperacion', d); if (r.ok) setCodigos(r.data.recoveryCodes); return r; }}>
              <p>{quedan === 0 ? 'No te queda ninguno.' : quedan === 1 ? 'El que te queda deja de servir.' : `Los ${quedan} que te quedan dejan de servir.`}</p>
            </Identidad>
          )}
        </Hoja>
      )}
    </>
  );
}

export interface Sesion { id: string; device: string; cuando: string; current: boolean }
export function Sesiones({ sesiones }: { sesiones: Sesion[] }) {
  const router = useRouter();
  const { ocupado, falla, enviar } = useEnvio();
  const cerrar = async (pedido: () => ReturnType<typeof accion<'acceso.sesion.cerrar'>> | ReturnType<typeof accion<'acceso.sesion.cerrarOtras'>>, texto: string) => { const r = await enviar<unknown>(pedido); if (r?.ok) avisar(texto); router.refresh(); };
  return (
    <>
      <ul className="filas">
        {sesiones.map((s) => (
          <li key={s.id} className="fila">
            <span className="cuerpo"><b>{s.device}</b><span>{s.current ? 'Es esta' : `Última vez: ${s.cuando}`}</span></span>
            {!s.current && <Boton ocupado={ocupado} onClick={() => void cerrar(() => accion('acceso.sesion.cerrar', { id: s.id }), 'Sesión cerrada.')}>Cerrar<span className="oculto"> la sesión de {s.device}</span></Boton>}
          </li>
        ))}
      </ul>
      <Falla falla={falla} />
      {sesiones.length > 1 && <div><Boton ocupado={ocupado} onClick={() => void cerrar(() => accion('acceso.sesion.cerrarOtras', {}), 'Quedó abierta solo esta.')}>Cerrar todas las demás</Boton></div>}
    </>
  );
}

export interface Persona { id: string; name: string; email: string; role: AdminRole; estado: string; deshabilitada: boolean; esYo: boolean }
export function Personas({ personas }: { personas: Persona[] }) {
  const router = useRouter();
  const [abierta, setAbierta] = useState<{ name: string; email: string; role: AdminRole; ya: boolean } | null>(null);
  const [enlace, setEnlace] = useState<string | null>(null);
  const [copiado, setCopiado] = useState('');
  const { ocupado, falla, enviar } = useEnvio();
  async function acceso(p: Persona, disabled: boolean, volviendo = false) {
    const r = await enviar(() => accion('acceso.persona', { id: p.id, disabled }));
    router.refresh();
    if (r?.ok && !volviendo) avisarConDeshacer(disabled ? `${p.name} ya no puede entrar.` : `${p.name} puede volver a entrar.`, () => void acceso(p, !disabled, true));
  }
  const poner = (c: Partial<NonNullable<typeof abierta>>) => setAbierta((a) => a && { ...a, ...c });
  const mensaje = enlace ? `Este es tu enlace para entrar al panel de Jenny Rojas. Vale 72 horas y se usa una sola vez: ${enlace}` : '';
  return (
    <>
      <ul className="filas">
        {personas.map((p) => (
          <li key={p.id} className="fila persona">
            <span className="cuerpo"><b>{p.name}{p.esYo && <span className="suave"> · vos</span>}</b><span>{p.email}</span><span>{p.role === 'duena' ? 'Ve todo' : 'No ve consultas ni agenda'} · {p.estado}</span></span>
            {!p.esYo && (
              <span className="junto">
                {!p.deshabilitada && <button type="button" className="texto-boton" onClick={() => { setEnlace(null); setAbierta({ name: p.name, email: p.email, role: p.role, ya: true }); }}>Enlace nuevo<span className="oculto"> para {p.name}</span></button>}
                <button type="button" className="texto-boton" disabled={ocupado} onClick={() => void acceso(p, !p.deshabilitada)}>{p.deshabilitada ? 'Devolverle el acceso' : 'Sacarle el acceso'}<span className="oculto"> a {p.name}</span></button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <Falla falla={falla} />
      <div><Boton onClick={() => { setEnlace(null); setAbierta({ name: '', email: '', role: 'soporte', ya: false }); }}>Sumar a alguien</Boton></div>
      {abierta && (
        <Hoja titulo={enlace ? 'Mandale este enlace' : abierta.ya ? `Enlace nuevo para ${abierta.name}` : 'Sumar a alguien'} alCerrar={() => { setAbierta(null); router.refresh(); }}>
          {enlace ? (
            <>
              <p>Con él elige su contraseña. Vale 72 horas y se usa una sola vez. Mandáselo solo a esa persona.</p>
              <p className="copiable">{enlace}</p>
              <a className="boton principal entero" href={whatsappUrl('', mensaje)} target="_blank" rel="noopener">Mandarlo por WhatsApp</a>
              <Boton entero onClick={async () => setCopiado((await copiar(enlace)) ? 'Enlace copiado.' : 'No se pudo copiar. Seleccionalo con el dedo.')}>Copiar</Boton>
              <p role="status" className="chico suave">{copiado}</p>
            </>
          ) : (
            <Identidad boton="Crear el enlace" mientras="Creando…" alEnviar={async (identity) => {
              const r = await accion('acceso.invitar', { name: abierta.name, email: abierta.email, role: abierta.role, identity });
              if (r.ok) setEnlace(r.data.url);
              return r;
            }}>
              {abierta.ya ? <p>Sirve si se olvidó la contraseña. Al usarlo, se cierran sus otras sesiones.</p> : (
                <>
                  <Texto rotulo="Nombre" valor={abierta.name} alCambiar={(name) => poner({ name })} required letras={80} autoComplete="off" autoCapitalize="words" enterKeyHint="next" />
                  <Texto rotulo="Email" type="email" inputMode="email" valor={abierta.email} alCambiar={(email) => poner({ email })} required autoComplete="off" autoCapitalize="none" autoCorrect="off" enterKeyHint="next" />
                  <Opciones rotulo="Qué puede ver" valor={abierta.role} alCambiar={(role) => poner({ role })} opciones={[['soporte', 'Solo el sitio', 'Trabajos, fotos con sus permisos, textos y ajustes, menos tu contacto. No ve consultas ni agenda.'], ['duena', 'Todo', 'También las consultas y la agenda, con los datos de tus clientas.']]} />
                </>
              )}
            </Identidad>
          )}
        </Hoja>
      )}
    </>
  );
}
