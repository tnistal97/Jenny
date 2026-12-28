// Calendario de disponibilidad: decide qué se puede consultar cada día. Es una función pura: recibe todo
// (ajustes, reservas, bloqueos y «ahora») y no toca la base ni el reloj.
//
// Jenny trabaja por jornada o por media jornada, no por turnos: el día se divide en mañana, tarde y noche.
// Los datos de entrada no traen nada privado (ni nombres, ni lugares, ni motivos): lo que no entra no puede
// salir. Disponible siempre quiere decir «se puede consultar»: la fecha se confirma hablando con ella.
import { addDays, addMonths, daysOfMonth, monthOf, toInstant, toLocal, weekday } from '@/lib/fechas';
import type { BookingStatus } from './estados';

export const DAY_PARTS = ['manana', 'tarde', 'noche'] as const;
export type DayPart = (typeof DAY_PARTS)[number];
export const DAY_PART_LABEL: Record<DayPart, string> = { manana: 'mañana', tarde: 'tarde', noche: 'noche' };
/** Minutos desde la medianoche. La mañana empieza temprano: las producciones y las novias también. */
export const DAY_PART_RANGE: Record<DayPart, { from: number; to: number }> = {
  manana: { from: 6 * 60, to: 13 * 60 },
  tarde: { from: 13 * 60, to: 19 * 60 },
  noche: { from: 19 * 60, to: 24 * 60 },
};

/**
 * libre     todo lo que Jenny trabaja ese día está sin compromisos
 * parcial   una parte está ocupada, o hay algo sin confirmar: conviene preguntar
 * completo  es un día de trabajo y no queda lugar
 * cerrado   Jenny no trabaja ese día o lo bloqueó
 * pasado    ya pasó, o no llega la anticipación mínima
 */
export const DAY_STATES = ['libre', 'parcial', 'completo', 'cerrado', 'pasado'] as const;
export type DayState = (typeof DAY_STATES)[number];
export const DAY_STATE_LABEL: Record<DayState, string> = {
  libre: 'Disponible para consultar', parcial: 'Consultá según el horario', completo: 'Completo', cerrado: 'No disponible', pasado: 'Fecha pasada',
};

export interface CalendarSettings {
  /** Mientras sea false, el sitio no muestra ningún calendario. */
  published: boolean;
  /** Partes del día que trabaja cada día de la semana (0 = domingo). */
  week: DayPart[][];
  /** Anticipación mínima para consultar, en días. */
  minNoticeDays: number;
  /** Hasta cuántos meses adelante se muestra. */
  monthsAhead: number;
  /** Tiempo libre que tiene que quedar en una parte del día para ofrecerla, en minutos. */
  minFreeMinutes: number;
}
export interface AgendaBooking { startsAt: Date; endsAt: Date; beforeMinutes: number; afterMinutes: number; status: BookingStatus }
export interface AgendaBlock { startsAt: Date; endsAt: Date }

export interface PublicDay { date: string; state: DayState; /** Partes del día por las que se puede consultar. */ parts: DayPart[] }
export interface PublicAvailability { month: string; minMonth: string; maxMonth: string; days: PublicDay[] }

const MINUTO = 60_000;
interface Span { from: number; to: number }

/** El tramo libre más largo de una parte del día, en minutos, descontando lo ocupado. */
export function longestFree(range: Span, busy: Span[]): number {
  let desde = range.from;
  let mayor = 0;
  for (const b of [...busy].sort((x, y) => x.from - y.from)) {
    if (b.to <= desde || b.from >= range.to) continue;
    mayor = Math.max(mayor, b.from - desde);
    desde = Math.max(desde, b.to);
  }
  return Math.max(mayor, range.to - desde, 0);
}

const isFree = (range: Span, busy: Span[], min: number) => longestFree(range, busy) >= Math.min(min, range.to - range.from);

export function computeDay(date: string, now: Date, settings: CalendarSettings, bookings: AgendaBooking[], blocks: AgendaBlock[]): PublicDay {
  const hoy = toLocal(now).date;
  if (date < addDays(hoy, settings.minNoticeDays) || date < hoy) return { date, state: 'pasado', parts: [] };
  const trabaja = settings.week[weekday(date)] ?? [];
  if (trabaja.length === 0) return { date, state: 'cerrado', parts: [] };

  const medianoche = toInstant(date, 0).getTime();
  const enMinutos = (desde: number, hasta: number): Span => ({ from: (desde - medianoche) / MINUTO, to: (hasta - medianoche) / MINUTO });
  const ocupacion = (b: AgendaBooking) => enMinutos(b.startsAt.getTime() - b.beforeMinutes * MINUTO, b.endsAt.getTime() + b.afterMinutes * MINUTO);
  const bloqueado = blocks.map((b) => enMinutos(b.startsAt.getTime(), b.endsAt.getTime()));
  const firme = bookings.filter((b) => b.status === 'confirmada' || b.status === 'realizada').map(ocupacion);
  const tentativo = bookings.filter((b) => b.status === 'tentativa').map(ocupacion);

  // Un bloqueo es una decisión de Jenny, no trabajo tomado: si tapa el día entero, el día está cerrado.
  if (trabaja.every((p) => !isFree(DAY_PART_RANGE[p], bloqueado, settings.minFreeMinutes))) return { date, state: 'cerrado', parts: [] };

  const parts = trabaja.filter((p) => isFree(DAY_PART_RANGE[p], [...bloqueado, ...firme], settings.minFreeMinutes));
  if (parts.length === 0) return { date, state: 'completo', parts };
  const sinDudas = trabaja.every((p) => isFree(DAY_PART_RANGE[p], [...bloqueado, ...firme, ...tentativo], settings.minFreeMinutes));
  return { date, state: sinDudas ? 'libre' : 'parcial', parts };
}

export function computeMonth(month: string, now: Date, settings: CalendarSettings, bookings: AgendaBooking[], blocks: AgendaBlock[]): PublicAvailability {
  const minMonth = monthOf(toLocal(now).date);
  const maxMonth = addMonths(minMonth, settings.monthsAhead);
  const visible = settings.published && month >= minMonth && month <= maxMonth;
  return { month, minMonth, maxMonth, days: visible ? daysOfMonth(month).map((d) => computeDay(d, now, settings, bookings, blocks)) : [] };
}
