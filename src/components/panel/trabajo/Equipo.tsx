'use client';
import { useState } from 'react';
import type { Credit, Project } from '@/domain/contenido';
import { avisarConDeshacer } from '@/lib/panel/avisos';
import type { EnEdicion } from '@/lib/panel/documento';
import { Area, Interruptor, Texto, Una } from '../campos';
import { Guardado } from '../editor/Guardado';
import { Hoja } from '../Hoja';

const ROLES = ['Fotografía', 'Peinado', 'Estilismo', 'En la foto', 'Marca', 'Producción'] as const;
const PELO_DE_OTRA = 'El peinado es de otra persona del equipo.';

/** Quién más trabajó. Cada nombre se queda acá hasta que ella marca que puede aparecer. */
export function Equipo({ e }: { e: EnEdicion<'proyecto'> }) {
  const { borrador, cambiar, campos } = e;
  const [abierto, setAbierto] = useState<number | null>(null);
  const editar = (i: number, c: Partial<Credit>) => cambiar((p) => ({ ...p, credits: p.credits.map((x, n) => (n === i ? { ...x, ...c } : x)) }));
  const sumar = (role: string) => { cambiar((p) => ({ ...p, credits: [...p.credits, { role, name: null, account: null, visible: false }] })); setAbierto(borrador.credits.length); };
  const quedan = ROLES.filter((r) => !borrador.credits.some((c) => c.role === r));
  const actual = abierto === null ? undefined : borrador.credits[abierto];
  const otroPeino = borrador.credits.some((c) => /pelo|peinad|hair/i.test(c.role)) && !borrador.crafts.includes('hair');

  function quitar(i: number) {
    const antes = borrador.credits;
    setAbierto(null);
    cambiar((p) => ({ ...p, credits: p.credits.filter((_, n) => n !== i) }));
    avisarConDeshacer('Lo sacaste del equipo.', () => cambiar((p: Project) => ({ ...p, credits: antes })));
  }
  const problema = (i: number) => campos[`credits.${i}.account`] ?? campos[`credits.${i}.name`] ?? campos[`credits.${i}.role`];
  return (
    <>
      {borrador.credits.length > 0 && (
        <ul className="filas">
          {borrador.credits.map((c, i) => (
            <li key={i}><button type="button" className="fila abre" onClick={() => setAbierto(i)}><span className="cuerpo">
              <b>{c.name || (c.account && `@${c.account}`) || 'Falta el nombre'}</b>
              <span>{c.role || 'Sin rol'} · {c.visible ? 'Aparece en el sitio' : 'No aparece en el sitio'}</span>
              {problema(i) && <span className="falta">{problema(i)}</span>}
            </span></button></li>
          ))}
        </ul>
      )}
      <div className="campo">
        <span className="rotulo" id="sumar-equipo">{borrador.credits.length ? 'Sumar a alguien más' : 'Sumar a alguien'}</span>
        <div className="fichas" role="group" aria-labelledby="sumar-equipo">
          {[...quedan, 'Otra persona'].map((r) => <button key={r} type="button" className="ficha" onClick={() => sumar(r === 'Otra persona' ? '' : r)}>{r}</button>)}
        </div>
        <p className="ayuda">Queda anotado acá. En el sitio aparece solo quien vos marques.</p>
      </div>
      {(borrador.disclaimer !== null || otroPeino) && (
        <Area rotulo="Aclaración que se ve siempre" rows={2} valor={borrador.disclaimer ?? ''} letras={160} alCambiar={(v) => cambiar({ disclaimer: v || null })} placeholder={PELO_DE_OTRA}
          ayuda="Se lee en el trabajo aunque no pongas el nombre de la otra persona." />
      )}
      {otroPeino && !borrador.disclaimer && <button type="button" className="texto-boton" onClick={() => cambiar({ disclaimer: PELO_DE_OTRA })}>Aclarar que el peinado es de otra persona</button>}

      {actual && abierto !== null && (
        <Hoja titulo="Quién trabajó" alCerrar={() => setAbierto(null)} arriba={<Guardado estado={e.guardado.estado} />}>
          <Una rotulo="Qué hizo" valor={ROLES.find((r) => r === actual.role) ?? 'otro'} alCambiar={(v) => editar(abierto, { role: v === 'otro' ? '' : v })} opciones={[...ROLES.map((r) => [r, r] as const), ['otro', 'Otra cosa']]} />
          {!ROLES.some((r) => r === actual.role) && <Texto rotulo="¿Qué?" valor={actual.role} letras={40} alCambiar={(role) => editar(abierto, { role })} autoCapitalize="sentences" />}
          <Texto rotulo="Nombre" valor={actual.name ?? ''} letras={80} alCambiar={(v) => editar(abierto, { name: v || null })} autoComplete="off" autoCapitalize="words" enterKeyHint="next" />
          <Texto rotulo="Instagram" prefijo="@" valor={actual.account ?? ''} alCambiar={(v) => editar(abierto, { account: v.replace(/^@/, '') || null })} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} problema={campos[`credits.${abierto}.account`]} enterKeyHint="done" />
          <Interruptor rotulo="Puede aparecer en el sitio" valor={actual.visible} alCambiar={(visible) => editar(abierto, { visible })} ayuda="Prendelo cuando te haya dicho que sí. El permiso para la foto no alcanza: el nombre se pregunta aparte." />
          <div className="grupo-botones"><button type="button" className="texto-boton" onClick={() => quitar(abierto)}>Sacar del equipo</button></div>
        </Hoja>
      )}
    </>
  );
}
