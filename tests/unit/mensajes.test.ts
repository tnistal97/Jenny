import { describe, expect, it } from 'vitest';
import { normalizePhone, parseInquiry, phoneText, readContact } from '@/domain/consultas';
import { clientMessage, CODE, confirmationMessage, findCode, fullRequestMessage, newCode, permissionMessage, productionMessage, quoteMessage, withCode } from '@/domain/mensajes';
import { PRODUCTION_TYPES } from '@/domain/estados';
import textos from '@contenido/textos.json';
import { type PedidoValores, revisarPedido } from '@/lib/pedido';

const HUECOS = /undefined|null|NaN|\[|\]|\s{2,}|\s[,.;:]|,,|\.\.|\{|\}/;

describe('mensajes de WhatsApp', () => {
  it('el de la clienta nunca sale con huecos, complete lo que complete', () => {
    let n = 0;
    for (const services of [[], ['Maquillaje'], ['Maquillaje', 'Peinado', 'Cejas']]) for (const date of [null, '2027-03-20', 'cualquiera']) for (const zone of [null, ' Belgrano ']) for (const detail of [null, 'Tengo que estar lista a las 19', '¿Trabajás los domingos?']) for (const name of [null, 'Carla']) for (const reference of [null, 'Lila metalizado']) {
      const m = clientMessage({ services, date, zone, detail, name, reference }, 'contacto', 'K7QF4M');
      n += 1;
      expect(m, m).not.toMatch(HUECOS);
      expect(m).toMatch(/^Hola Jenny.*\? \(web: contacto · K7QF4M\)$/);
    }
    expect(n).toBe(216);
  });
  it('sin base no lleva código: no habría dónde buscarlo', () => {
    expect(clientMessage({ services: ['Cejas'] }, 'contacto')).toMatch(/\(web: contacto\)$/);
  });
  it('dice el día en palabras', () => {
    expect(clientMessage({ services: ['Maquillaje', 'Peinado'], date: '2027-03-20', zone: 'Belgrano', name: 'Carla', detail: 'Tengo que estar lista a las 19' }, 'contacto', 'K7QF4M'))
      .toBe('Hola Jenny, soy Carla. Te consulto por maquillaje y peinado para el sábado 20 de marzo, en Belgrano. Tengo que estar lista a las 19. ¿Podés ese día? (web: contacto · K7QF4M)');
  });
  it('el del pedido nombra cada tipo de producción y no lleva email ni teléfono', () => {
    for (const type of PRODUCTION_TYPES) for (const people of [null, 1, 3]) for (const date of [null, '2027-04-08']) {
      const m = productionMessage({ type, services: ['Maquillaje'], people, date, name: 'Lucía', company: people ? 'Estudio Ejemplo' : null, location: date ? 'Palermo' : null }, 'K7QF4M');
      expect(m, m).not.toMatch(HUECOS);
      expect(m).toContain('(web: pedido K7QF4M)');
      const entero = fullRequestMessage({ type, services: ['Maquillaje', 'Cejas'], people, date, name: 'Lucía', duration: people ? 'Jornada (8 h)' : null, detail: date ? 'Dos looks por modelo' : null, reference: people ? 'Lila metalizado' : null, when: people ? null : 'en marzo', email: date ? 'lu@ejemplo.com' : '', phone: people ? '11 2233-4455' : '' });
      expect(entero, entero).not.toMatch(HUECOS);
      expect(entero).toMatch(/\? \(web: producciones\)$/);
    }
  });
  it('el pedido que manda la propia persona dice por dónde contestarle y, sin fecha, más o menos cuándo', () => {
    const p = { type: 'campana' as const, services: ['Maquillaje'], people: 3, date: null, when: 'en marzo', name: 'Lucía' };
    expect(fullRequestMessage({ ...p, email: 'lu@ejemplo.com', phone: '11 2233-4455' })).toBe('Hola Jenny, soy Lucía. Estoy armando una campaña: más o menos en marzo, 3 personas, maquillaje. Mi mail es lu@ejemplo.com y mi teléfono, 11 2233-4455. ¿Podés? (web: producciones)');
    expect(fullRequestMessage({ ...p, email: 'lu@ejemplo.com' })).toContain('Mi mail es lu@ejemplo.com. ¿Podés?');
  });
  it('un WhatsApp se lee como se dicta, con las mismas cifras', () => {
    expect(phoneText('5491122334455')).toBe('+54 9 11 2233-4455');
    expect(phoneText('5493512233445')).toBe('+54 9 351 223-3445');
    expect(phoneText('59899123456')).toBe('+59899123456');
  });
  it('si no marcó nada, el mensaje no decide por ella', () => {
    expect(clientMessage({ services: [] }, 'contacto', 'K7QF4M')).toBe('Hola Jenny, vengo de tu web. Te quiero hacer una consulta. ¿Cómo trabajás y cuánto sale? (web: contacto · K7QF4M)');
  });
  it('los que ya vienen escritos en el sitio admiten el código', () => {
    const todos = [textos.mensajes.produccion, ...textos.servicios.map((s) => s.whatsapp)];
    for (const m of todos) expect(withCode(m, 'K7QF4M'), m).toMatch(/\(web: [\w-]+ · K7QF4M\)$/);
  });
  it('el presupuesto y la confirmación se leen enteros', () => {
    expect(quoteMessage({ name: 'Carla', amount: 90000, currency: 'ARS', date: '2027-03-20', detail: 'maquillaje y retoques', validUntil: '2027-02-28' }))
      .toBe('¡Hola, Carla! Te paso el valor para el sábado 20 de marzo: $ 90.000. Incluye: maquillaje y retoques. Vale hasta el domingo 28 de febrero. Si te sirve, avisame y te guardo la fecha.');
    expect(quoteMessage({ amount: 150.5, currency: 'USD' })).not.toMatch(HUECOS);
    expect(confirmationMessage({ date: '2027-03-20', time: '19:00', location: 'Belgrano' })).toBe('¡Hola! Quedó confirmado para el sábado 20 de marzo a las 19:00, en Belgrano. Cualquier cambio, avisame por acá.');
    for (const to of ['persona', 'autor'] as const) expect(permissionMessage({ to, ads: true })).not.toMatch(HUECOS);
  });
  it('el código se reconoce dentro del mensaje pegado y no se inventa', () => {
    for (let i = 0; i < 200; i++) { const c = newCode(); expect(c).toMatch(CODE); expect(findCode(`Hola (web: cejas · ${c})`)).toBe(c); }
    expect(findCode('Hola Jenny, quiero un turno para el sábado (gracias)')).toBeNull();
    expect(findCode('MAQUILLAJE URGENTE')).toBeNull();
  });
});

const pedido = { kind: 'produccion', type: 'editorial', services: ['makeup'], dateTbd: true, name: 'Lucía', email: 'lucia@example.com' };
describe('pedido de producción', () => {
  it('con lo mínimo alcanza', () => {
    const r = parseInquiry(pedido);
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ people: null, date: null, company: null, phone: null, duration: 'no-se' });
  });
  it('explica cada dato que falta', () => {
    const r = parseInquiry({ kind: 'produccion', services: [], people: 'muchas', date: '2020-01-01', name: ' ', email: 'lucia@', phone: '123' });
    expect(r.success).toBe(false);
    const mensajes = Object.fromEntries(r.error!.issues.map((i) => [i.path.join('.'), i.message]));
    expect(mensajes).toMatchObject({
      type: 'Elegí el tipo de producción. Si no está en la lista, marcá Otro.', services: 'Marcá al menos un servicio.', people: 'Escribí un número entre 1 y 500.',
      date: 'Esa fecha ya pasó. Revisá el día y el año.', name: 'Escribí tu nombre.', phone: 'Revisá el número, con código de área: 11 2233-4455.',
    });
    expect(mensajes.email).toContain('Al email le falta una parte');
    expect(parseInquiry({ ...pedido, email: '', phone: '' }).error!.issues[0]!.message).toBe('Dejá un email o un WhatsApp para que Jenny te pueda responder.');
    expect(parseInquiry({ ...pedido, dateTbd: false }).error!.issues[0]!.message).toBe('Elegí la fecha o marcá Todavía no está definida.');
    expect(parseInquiry(null).success).toBe(false);
  });
});

describe('teléfonos y contactos', () => {
  it('lleva las formas usuales al formato de WhatsApp', () => {
    for (const v of ['11 2233-4455', '011 2233 4455', '011 15 2233-4455', '11 15 2233 4455', '+54 9 11 2233 4455', '+54 11 2233-4455', '5491122334455']) expect(normalizePhone(v), v).toBe('5491122334455');
    expect(normalizePhone('0351 15 422-3344')).toBe('5493514223344');
    for (const v of ['2233-4455', '', null, '+1 305 555 0100 22']) expect(normalizePhone(v), String(v)).toBeNull();
  });
  it('distingue teléfono, email e Instagram', () => {
    expect(readContact('11 2233-4455').phone).toBe('11 2233-4455');
    expect(readContact('Lucia@Example.com').email).toBe('lucia@example.com');
    expect(readContact('https://www.instagram.com/alguien.mua/?hl=es').instagram).toBe('alguien.mua');
    expect(readContact('@alguien').instagram).toBe('alguien');
  });
});

describe('lo que controla el navegador', () => {
  it('dice lo mismo que el servidor', () => {
    const base: PedidoValores = { type: 'editorial', services: ['makeup'], people: '', date: '', dateTbd: true, duration: 'no-se', location: '', name: 'Lucía', company: '', email: 'lucia@example.com', phone: '', detail: '' };
    const casos: Array<Partial<PedidoValores>> = [
      {}, { type: '' }, { services: [] }, { people: '0' }, { people: '501' }, { people: '500' }, { people: 'tres' }, { dateTbd: false }, { dateTbd: false, date: '2020-01-01' }, { name: ' ' }, { email: '' }, { email: 'lucia@' },
      { email: '', phone: '123' }, { email: '', phone: '11 2233-4455' }, { phone: 'hola que tal' },
    ];
    for (const c of casos) {
      const v = { ...base, ...c };
      const servidor = parseInquiry({ kind: 'produccion', ...v, date: v.date || null });
      const mensajes = servidor.success ? [] : servidor.error.issues.map((i) => i.message);
      expect(revisarPedido(v).map(([, m]) => m).sort(), JSON.stringify(c)).toEqual(mensajes.sort());
    }
  });
});
