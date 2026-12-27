// Fechas y horas del negocio. Un día es una cadena "AAAA-MM-DD" y una hora, los minutos desde la
// medianoche: así una reserva del sábado es del sábado sin importar dónde corra el servidor.
export const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

const MINUTO = 60_000;
const DIA = 86_400_000;
const partes = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

const comoUtc = (date: string) => {
  const [y = 0, m = 1, d = 1] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

export const isValidDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(comoUtc(date)).toISOString().slice(0, 10) === date;

/** Día y minuto locales de un instante. */
export function toLocal(instant: Date): { date: string; minute: number } {
  const p = Object.fromEntries(partes.formatToParts(instant).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) };
}

/** Instante de un día y minuto locales. El minuto puede pasar de 1440: cae en el día siguiente. */
export function toInstant(date: string, minute: number): Date {
  const local = comoUtc(date) + minute * MINUTO;
  const offset = (at: number) => {
    const { date: d, minute: m } = toLocal(new Date(at));
    return comoUtc(d) + m * MINUTO - Math.floor(at / MINUTO) * MINUTO;
  };
  const guess = local - offset(local);
  return new Date(local - offset(guess));
}

export const today = (now = new Date()) => toLocal(now).date;
export const addDays = (date: string, days: number) => new Date(comoUtc(date) + days * DIA).toISOString().slice(0, 10);
/** 0 = domingo. */
export const weekday = (date: string) => new Date(comoUtc(date)).getUTCDay();
export const monthOf = (date: string) => date.slice(0, 7);
export function addMonths(month: string, count: number): string {
  const [y = 0, m = 1] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + count, 1)).toISOString().slice(0, 7);
}
export function daysOfMonth(month: string): string[] {
  const first = `${month}-01`;
  const out: string[] = [];
  for (let d = first; monthOf(d) === month; d = addDays(d, 1)) out.push(d);
  return out;
}

export const minuteToTime = (minute: number) => `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
export function timeToMinute(time: string): number {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
}

const formato = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('es-AR', { ...options, timeZone: 'UTC' });
  return (date: string) => f.format(new Date(comoUtc(date.length === 7 ? `${date}-01` : date)));
};
/** "sábado, 13 de febrero" */
export const formatDay = formato({ weekday: 'long', day: 'numeric', month: 'long' });
/** "sábado, 13 de febrero de 2027" */
export const formatDayLong = formato({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
/** "13/2/2027" */
export const formatDayShort = formato({ day: 'numeric', month: 'numeric', year: 'numeric' });
/** "febrero de 2027" */
export const formatMonth = formato({ month: 'long', year: 'numeric' });
