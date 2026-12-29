'use client';
// Los dos permisos que necesita una foto: el de quien aparece y el de quien la sacó. Se cargan una vez para
// todas las fotos de un trabajo, o para una sola desde su ficha.
import { useEffect, useRef, useState } from 'react';
import { AUTHOR_PERMISSION_LABEL, type AuthorPermission, SUBJECT_PERMISSION_LABEL, type SubjectPermission } from '@/domain/estados';
import { fail } from '@/domain/resultado';
import { crearAlmacen } from '@/lib/panel/almacen';
import { accion, insistir } from '@/lib/panel/cliente';
import { type Foto, tienePermiso } from '@/lib/panel/fotos';
import { conservar, type EstadoGuardado, useGuardador } from '@/lib/panel/guardador';
import { diaCompleto } from '@/lib/panel/palabras';
import { Area, Interruptor, Una } from '../campos';
import { Guardado } from '../editor/Guardado';
import { Boton } from '../piezas';
import { PedirPermiso } from './PedirPermiso';

export interface DatosDePermiso { subjectPermission: SubjectPermission; authorPermission: AuthorPermission; permissionNote: string; adsAllowed: boolean; showsMinor: boolean }
const VACIO: DatosDePermiso = { subjectPermission: 'pendiente', authorPermission: 'pendiente', permissionNote: '', adsAllowed: false, showsMinor: false };
const permisoDe = (f: Foto | undefined): DatosDePermiso => (f ? { subjectPermission: f.subjectPermission, authorPermission: f.authorPermission, permissionNote: f.permissionNote ?? '', adsAllowed: f.adsAllowed, showsMinor: f.showsMinor } : VACIO);
const iguales = (a: DatosDePermiso, b: DatosDePermiso) => (Object.keys(VACIO) as Array<keyof DatosDePermiso>).every((k) => a[k] === b[k]);
/** La que deja la carga inicial cuenta que todavía no hay permiso: no sirve como constancia de un «sí». */
const esDeLaCarga = (nota: string) => nota.startsWith('Ya estaba publicada en la web anterior');
const necesitaConstancia = (v: DatosDePermiso) => v.subjectPermission === 'autorizada' || v.authorPermission === 'autorizada';
const sinConstancia = (v: DatosDePermiso) => necesitaConstancia(v) && (!v.permissionNote.trim() || esDeLaCarga(v.permissionNote));

const APARECE = (['autorizada', 'pendiente', 'no_aparece', 'rechazada'] as const).map((v) => [v, SUBJECT_PERMISSION_LABEL[v]] as const);
const AUTOR = (['autorizada', 'pendiente', 'propia', 'rechazada'] as const).map((v) => [v, AUTHOR_PERMISSION_LABEL[v]] as const);

interface Props { /** El trabajo o la foto de la que se habla. */ de: string; fotos: readonly Foto[]; /** Las que todavía están subiendo: reciben lo mismo cuando llegan. */ enCamino?: number; alGuardar: (ids: string[]) => void; /** Para mostrarlo arriba, donde se mira. `frenado`: marcó un «sí» sin anotar de quién, así que no se guardó. */ alEstado?: (estado: EstadoGuardado, frenado: boolean) => void }

export function Permisos({ de, fotos, enCamino = 0, alGuardar, alEstado }: Props) {
  const [pedir, setPedir] = useState<'persona' | 'autor' | null>(null);
  const ids = useRef<string[]>([]);
  // Lo eligió mientras subían: vale para toda la tanda, también para las que faltan llegar y aunque cambie de pantalla.
  const [tanda] = useState(() => conservar(`tanda:${de}`, () => crearAlmacen({ vale: false, aplicadas: new Set<string>() as ReadonlySet<string> })));
  const avisarAfuera = useRef(alGuardar);
  useEffect(() => { ids.current = fotos.map((f) => f.id); avisarAfuera.current = alGuardar; });

  const [guardado, g] = useGuardador<DatosDePermiso, unknown>(`permisos:${de}`, {
    inicial: permisoDe(fotos[0]),
    async guardar(v) {
      const lista = ids.current;
      const r = lista.length ? await accion('foto.guardar', { ids: lista, fields: { ...v } }) : ({ ok: true, data: undefined } as const);
      if (r.ok) { tanda.poner((t) => ({ ...t, aplicadas: new Set(lista) })); avisarAfuera.current(lista); }
      return r;
    },
    // Si el panel se recarga al ir a buscar la fecha en WhatsApp, lo marcado sigue acá.
    respaldo: `permisos:${de}`,
    frenar: (v) => (sinConstancia(v) ? fail('validacion', 'Falta la constancia.', { permissionNote: 'Anotá quién dijo que sí, por dónde y cuándo.' }) : null),
  });
  const v = guardado.valor;
  // Es lo que ella misma marcó hace un rato: vuelve solo, con el aviso de lo que falta.
  useEffect(() => { if (guardado.recuperable) g.recuperar(); }, [guardado.recuperable, g]);
  const frenado = sinConstancia(v);
  useEffect(() => { alEstado?.(guardado.estado, frenado); }, [guardado.estado, frenado, alEstado]);
  const campos = guardado.falla?.fields ?? {};
  const cambiar = (c: Partial<DatosDePermiso>) => {
    tanda.poner((t) => ({ ...t, vale: true }));
    const dijoQueSi = c.subjectPermission === 'autorizada' || c.authorPermission === 'autorizada';
    g.cambiar({ ...c, ...(dijoQueSi && esDeLaCarga(v.permissionNote) ? { permissionNote: '' } : {}) });
    // Un «no» no espera dos segundos: la foto sale del sitio ahora.
    if (c.subjectPermission === 'rechazada' || c.authorPermission === 'rechazada') void g.guardarYa();
  };

  // Llegó una foto de la tanda: recibe los permisos que ya eligió para todas.
  useEffect(() => {
    const nuevas = fotos.filter((f) => !tanda.leer().aplicadas.has(f.id) && !iguales(permisoDe(f), g.leer().valor)).map((f) => f.id);
    if (tanda.leer().vale && nuevas.length && !g.sinGuardar) {
      tanda.poner((t) => ({ ...t, aplicadas: new Set([...t.aplicadas, ...nuevas]) }));
      void insistir(() => accion('foto.guardar', { ids: nuevas, fields: { ...g.leer().valor } })).then((r) => { if (r.ok) avisarAfuera.current(nuevas); else tanda.poner((t) => ({ ...t, aplicadas: new Set([...t.aplicadas].filter((id) => !nuevas.includes(id))) })); });
    }
    if (enCamino === 0 && nuevas.length === 0 && !g.sinGuardar) tanda.poner((t) => (t.vale ? { ...t, vale: false } : t));
  }, [fotos, enCamino, g, guardado, tanda]);

  const alDia = guardado.estado === 'al_dia' || guardado.estado === 'guardado';
  const distintas = alDia && enCamino === 0 ? fotos.flatMap((f, i) => (iguales(permisoDe(f), v) ? [] : [i + 1])) : [];

  const plazo = fotos.flatMap((f) => (f.provisionalUntil && !f.ownerDecision && !tienePermiso(f) && !f.blockers.includes('vencida') ? [f.provisionalUntil] : [])).sort()[0];
  const decididas = fotos.filter((f) => f.ownerDecision && f.blockers.length === 0 && !tienePermiso(f)).length;
  return (
    <div className="grupo">
      {decididas > 0 && <p className="nota">{fotos.length === 1 ? 'Ya se ve en el sitio, como en tu primera web, pero falta' : 'Ya se ven en el sitio, como en tu primera web, pero falta'} el permiso escrito. Pedilo y anotalo acá. Un «no» la saca en el momento y para siempre.</p>}
      {plazo && <p className="nota">{fotos.length === 1 ? 'Se ve' : 'Se ven'} por un plazo, hasta el {diaCompleto(plazo)}. Después {fotos.length === 1 ? 'desaparece sola' : 'desaparecen solas'} del sitio, salvo que cargues los dos permisos.</p>}
      {distintas.length > 0 && (
        <div className="nota">
          <p>{distintas.length === 1 ? `La foto ${distintas[0]} tiene` : `Las fotos ${distintas.join(', ')} tienen`} otros permisos. Lo de acá abajo es de la primera.</p>
          <Boton onClick={() => { g.cambiar((x) => ({ ...x })); void g.guardarYa(); }}>Usar estos para todas</Boton>
        </div>
      )}
      <Una rotulo="Quien aparece" valor={v.subjectPermission} alCambiar={(x) => cambiar({ subjectPermission: x })} opciones={APARECE} problema={campos.subjectPermission}
        ayuda={v.subjectPermission === 'rechazada' ? 'No se muestra en ningún lado. Si estaba en el sitio, ya salió.' : undefined} />
      <Una rotulo={fotos.length === 1 ? 'Quien sacó la foto' : 'Quien sacó las fotos'} valor={v.authorPermission} alCambiar={(x) => cambiar({ authorPermission: x })} opciones={AUTOR} problema={campos.authorPermission}
        ayuda={v.authorPermission === 'rechazada' ? 'No se muestra en ningún lado. Si estaba en el sitio, ya salió.' : undefined} />
      {(necesitaConstancia(v) || v.permissionNote !== '') && (
        <div id="constancia"><Area rotulo={necesitaConstancia(v) ? 'Quién dijo que sí, por dónde y cuándo' : 'Lo que anotaste sobre el permiso'} valor={v.permissionNote} letras={600} alCambiar={(x) => cambiar({ permissionNote: x })} problema={campos.permissionNote}
          placeholder="Lucía, por WhatsApp, el 27 de diciembre" ayuda="Queda solo acá, no se publica. Guardá también una captura del chat." /></div>
      )}
      {(v.subjectPermission === 'pendiente' || v.authorPermission === 'pendiente') && (
        <div><Boton onClick={() => setPedir(v.subjectPermission === 'pendiente' ? 'persona' : 'autor')}>Pedir permiso por WhatsApp</Boton></div>
      )}
      {necesitaConstancia(v) && <Interruptor rotulo="También para publicidad" valor={v.adsAllowed} alCambiar={(x) => cambiar({ adsAllowed: x })} ayuda="Dijeron que sí a usarla en anuncios, no solo en el sitio." />}
      <Interruptor rotulo="Aparece una persona menor de edad" valor={v.showsMinor} alCambiar={(x) => cambiar({ showsMinor: x })} ayuda={v.showsMinor ? 'Hace falta el permiso escrito de quien la tiene a cargo: anotá quién lo dio.' : undefined} />
      <Guardado estado={guardado.estado} />
      {pedir && <PedirPermiso a={pedir} alCerrar={() => setPedir(null)} />}
    </div>
  );
}
