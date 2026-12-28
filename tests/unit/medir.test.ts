// Qué se le cuenta a Google y qué queda en la medición propia. Google es de mentira: nunca se le manda nada.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { medir } from '@/lib/medir';

const gtag = vi.fn();
const enviado: Blob[] = [];
const encendido = (medicion: 'si' | undefined, jennyAds: object | undefined = { consulta_enviada: 'AW-1/pedido', consulta_whatsapp: 'AW-1/chat' }) => {
  vi.stubGlobal('document', { documentElement: { dataset: { medicion } }, cookie: '' });
  vi.stubGlobal('location', { pathname: '/contacto/' });
  vi.stubGlobal('navigator', { sendBeacon: (_: string, cuerpo: Blob) => { enviado.push(cuerpo); return true; } });
  vi.stubGlobal('window', { gtag, jennyAds });
};
beforeEach(() => { gtag.mockClear(); enviado.length = 0; });
afterEach(() => { vi.unstubAllGlobals(); });
const conversiones = () => gtag.mock.calls.filter(([, nombre]) => nombre === 'conversion').map(([, , datos]) => datos as object);

describe('medir', () => {
  it('un toque en un botón de WhatsApp es una señal, no una conversión', async () => {
    encendido('si');
    medir('whatsapp_click', 'K7QF4M');
    expect(gtag.mock.calls.map(([, n]) => n)).toEqual(['whatsapp_click']);
    expect(conversiones()).toEqual([]);
    expect(JSON.parse(await enviado[0]!.text())).toMatchObject({ type: 'whatsapp_click', code: 'K7QF4M', path: '/contacto/' });
  });
  it('la consulta que abre el chat y el pedido que guardó el servidor sí, cada una con su etiqueta y su código', async () => {
    encendido('si');
    medir('consulta_whatsapp', 'K7QF4M');
    medir('consulta_enviada', 'P9QF4M');
    expect(conversiones()).toEqual([{ send_to: 'AW-1/chat', transaction_id: 'K7QF4M' }, { send_to: 'AW-1/pedido', transaction_id: 'P9QF4M' }]);
    // En la base, la primera es un toque más, con su código. La segunda ya está guardada como consulta: su código no se repite.
    const [chat, pedido] = await Promise.all(enviado.map(async (b) => JSON.parse(await b.text()) as Record<string, unknown>));
    expect([chat!.type, chat!.code, pedido!.type, pedido!.code]).toEqual(['whatsapp_click', 'K7QF4M', 'consulta_enviada', undefined]);
  });
  it('sin una etiqueta cargada no hay conversión, y sin Google no hay nada de Google', () => {
    encendido('si', { consulta_enviada: null, consulta_whatsapp: null });
    medir('consulta_whatsapp', 'K7QF4M');
    expect(conversiones()).toEqual([]);
    vi.stubGlobal('window', {});
    medir('consulta_enviada', 'K7QF4M');
    expect(enviado).toHaveLength(2);
  });
  it('con la medición apagada no se guarda nada', () => { encendido(undefined, undefined); medir('email_click'); expect(enviado).toEqual([]); });
});
