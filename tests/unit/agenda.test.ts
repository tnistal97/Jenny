import { describe, expect, it } from 'vitest';
import { type AgendaBooking, type CalendarSettings, computeDay, computeMonth, longestFree } from '@/domain/agenda';
import { toInstant } from '@/lib/fechas';

const ajustes: CalendarSettings = {
  published: true, minNoticeDays: 1, monthsAhead: 6, minFreeMinutes: 180,
  // Domingo cerrado; el resto, día completo.
  week: [[], ...Array.from({ length: 6 }, () => ['manana', 'tarde', 'noche'] as const)].map((d) => [...d]),
};
const ahora = toInstant('2027-03-01', 10 * 60);
const SABADO = '2027-03-06';
const reserva = (desde: number, hasta: number, extra: Partial<AgendaBooking> = {}): AgendaBooking => ({
  startsAt: toInstant(SABADO, desde * 60), endsAt: toInstant(SABADO, hasta * 60), beforeMinutes: 0, afterMinutes: 0, status: 'confirmada', ...extra,
});
const dia = (bookings: AgendaBooking[] = [], blocks: Array<{ startsAt: Date; endsAt: Date }> = [], date = SABADO) => computeDay(date, ahora, ajustes, bookings, blocks);

describe('disponibilidad por día', () => {
  it('un día de trabajo sin nada está libre', () => expect(dia()).toEqual({ date: SABADO, state: 'libre', parts: ['manana', 'tarde', 'noche'] }));
  it('un domingo no se trabaja', () => expect(dia([], [], '2027-03-07').state).toBe('cerrado'));
  it('hoy y lo que pasó no se ofrecen', () => {
    expect(dia([], [], '2027-03-01').state).toBe('pasado');
    expect(dia([], [], '2027-02-20').state).toBe('pasado');
  });
  it('una producción de día entero lo completa', () => expect(dia([reserva(7, 23)])).toMatchObject({ state: 'completo', parts: [] }));
  it('una mañana ocupada deja tarde y noche', () => expect(dia([reserva(8, 13)])).toMatchObject({ state: 'parcial', parts: ['tarde', 'noche'] }));
  it('la preparación y el traslado también ocupan', () => {
    expect(dia([reserva(8, 13)]).parts).toContain('tarde');
    expect(dia([reserva(8, 13, { afterMinutes: 240 })]).parts).toEqual(['noche']);
  });
  it('si en la mañana quedan tres horas seguidas, se puede consultar', () => expect(dia([reserva(6, 10)]).parts).toContain('manana'));
  it('una tentativa no cierra la fecha: invita a preguntar', () => expect(dia([reserva(7, 23, { status: 'tentativa' })])).toMatchObject({ state: 'parcial', parts: ['manana', 'tarde', 'noche'] }));
  it('una cancelada no cuenta', () => expect(dia([reserva(7, 23, { status: 'cancelada' })]).state).toBe('libre'));
  it('un día bloqueado está cerrado, no completo: no cuenta por qué', () => {
    const bloqueo = { startsAt: toInstant(SABADO, 0), endsAt: toInstant('2027-03-07', 0) };
    expect(dia([], [bloqueo])).toEqual({ date: SABADO, state: 'cerrado', parts: [] });
  });
  it('un trabajo que termina de madrugada ocupa la mañana siguiente solo si llega', () => {
    const noche = { ...reserva(20, 26), startsAt: toInstant('2027-03-05', 20 * 60), endsAt: toInstant('2027-03-05', 26 * 60) };
    expect(dia([noche]).state).toBe('libre');
  });
  it('la respuesta no trae ningún dato de la reserva', () => {
    const conDatos = { ...reserva(8, 13), title: 'Campaña secreta', address: 'Calle 123' } as AgendaBooking;
    expect(JSON.stringify(dia([conDatos]))).not.toMatch(/secreta|Calle/);
  });
});

describe('mes', () => {
  it('sin publicar no muestra ningún día', () => expect(computeMonth('2027-03', ahora, { ...ajustes, published: false }, [], []).days).toEqual([]));
  it('no muestra meses pasados ni más allá del tope', () => {
    expect(computeMonth('2027-02', ahora, ajustes, [], []).days).toEqual([]);
    expect(computeMonth('2027-10', ahora, ajustes, [], []).days).toEqual([]);
    expect(computeMonth('2027-09', ahora, ajustes, [], []).days).toHaveLength(30);
  });
});

describe('tramo libre más largo', () => {
  it('ignora lo que queda afuera y une lo superpuesto', () => {
    expect(longestFree({ from: 0, to: 100 }, [])).toBe(100);
    expect(longestFree({ from: 0, to: 100 }, [{ from: 20, to: 40 }, { from: 30, to: 50 }])).toBe(50);
    expect(longestFree({ from: 0, to: 100 }, [{ from: -50, to: 200 }])).toBe(0);
  });
});
