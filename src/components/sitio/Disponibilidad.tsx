'use client';
// Calendario público. Viene apagado: se muestra solo si Jenny prende la agenda y el calendario. Dice qué días se
// pueden consultar, nunca con quién ni dónde trabaja. Elegir un día completa la fecha de la consulta.
import { useEffect, useState } from 'react';
import { DAY_PART_LABEL, DAY_STATE_LABEL, type PublicAvailability, type PublicDay } from '@/domain/agenda';
import { enumerar } from '@/domain/mensajes';
import { addMonths, formatDay, formatMonth, monthOf, today, weekday } from '@/lib/fechas';

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export function Disponibilidad({ campo }: { /** id del campo de fecha que completa. */ campo: string }) {
  const [mes, setMes] = useState<string | null>(null);
  const [datos, setDatos] = useState<PublicAvailability | null>(null);
  const [falla, setFalla] = useState(false);
  const [elegido, setElegido] = useState<string | null>(null);

  // El mes sale del reloj de quien mira: la página es estática y se armó otro día.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setMes(monthOf(today())); }, []);
  useEffect(() => {
    if (!mes) return;
    const corte = new AbortController();
    fetch(`/api/disponibilidad/?mes=${mes}`, { signal: corte.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: PublicAvailability) => { setDatos(d); setFalla(false); })
      .catch((e: Error) => { if (e.name !== 'AbortError') setFalla(true); });
    return () => corte.abort();
  }, [mes]);

  if (falla) return <p className="ayuda">No pudimos cargar el calendario. Escribile igual con el día que tengas pensado.</p>;
  if (!mes || !datos) return <p className="ayuda" role="status">Cargando el calendario…</p>;

  const elegir = (d: PublicDay) => {
    setElegido(d.date);
    const input = document.getElementById(campo) as HTMLInputElement | null;
    if (!input) return;
    // React escucha el cambio solo si el valor se escribe con el método original del campo.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, d.date);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  // La semana empieza el lunes.
  const huecos = datos.days[0] ? (weekday(datos.days[0].date) + 6) % 7 : 0;
  const dia = datos.days.find((d) => d.date === elegido);
  return (
    <section className="calendario" aria-label="Días para consultar">
      <div className="calendario-mes">
        <button type="button" onClick={() => setMes(addMonths(mes, -1))} disabled={mes <= datos.minMonth}>Mes anterior</button>
        <h3 aria-live="polite">{formatMonth(mes)}</h3>
        <button type="button" onClick={() => setMes(addMonths(mes, 1))} disabled={mes >= datos.maxMonth}>Mes siguiente</button>
      </div>
      <ol className="calendario-semana" aria-hidden="true">{DIAS.map((d) => <li key={d}>{d.slice(0, 2)}</li>)}</ol>
      <ol className="calendario-dias">
        {datos.days.map((d, i) => {
          const abierto = d.state === 'libre' || d.state === 'parcial';
          return (
            <li key={d.date} style={i === 0 ? { gridColumnStart: huecos + 1 } : undefined}>
              <button type="button" data-estado={d.state} disabled={!abierto} aria-pressed={d.date === elegido} aria-label={`${formatDay(d.date)}: ${DAY_STATE_LABEL[d.state].toLowerCase()}`} onClick={() => elegir(d)}>{Number(d.date.slice(8))}</button>
            </li>
          );
        })}
      </ol>
      <p className="ayuda" role="status">
        {dia ? `${formatDay(dia.date)}: podés consultar por la ${enumerar(dia.parts.map((p) => DAY_PART_LABEL[p]))}. La fecha se confirma hablando con Jenny.` : 'Los días tachados ya no tienen lugar. Tocá uno para sumarlo a tu consulta.'}
      </p>
    </section>
  );
}
