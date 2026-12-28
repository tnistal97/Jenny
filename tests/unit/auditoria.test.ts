import { afterEach, describe, expect, it, vi } from 'vitest';
import { privacyText } from '@/domain/privacidad';
import { seedSite } from '@/content/semilla';

vi.mock('server-only', () => ({}));
const site = seedSite();
const con = (medicion: object) => ({ settings: { ...site.settings, medicion: { ...site.settings.medicion, ...medicion } } });

describe('M5 · la página de privacidad dice lo que el sitio hace', () => {
  const dice = (s: Parameters<typeof privacyText>[0], e: Parameters<typeof privacyText>[1]) => privacyText(s, e).join('\n');
  it('sin guardar nada, lo dice', () => { expect(dice(site, 'mensaje')).toMatch(/no guarda datos tuyos\. No usa cookies/); });
  it('dice dónde están los datos de verdad', () => {
    expect(dice(site, 'base')).toContain('En un servidor en Brasil.');
    for (const e of ['mensaje', 'base'] as const) expect(dice(site, e)).not.toMatch(/Netlify|Estados Unidos/);
  });
  it('cuenta que guarda el código del anuncio, y que a Google le puede avisar solo si Google Ads está conectado', () => {
    expect(dice(site, 'base')).toMatch(/código de ese anuncio; si la charla no avanza, se borra a los noventa días/);
    expect(dice(con({ ga4Id: 'G-ABC1234' }), 'base')).not.toContain('sin tu nombre ni tu contacto');
    expect(dice(con({ googleAdsId: 'AW-123456789' }), 'base')).toContain('sin tu nombre ni tu contacto');
  });
  it('con el panel cuenta la cookie, el origen, los plazos y lo que Jenny anota de un chat', () => {
    expect(dice(site, 'base')).toMatch(/puede anotar en su agenda privada[\s\S]*desde dónde llegaste[\s\S]*Una propia, que dura noventa días[\s\S]*doce meses[\s\S]*hasta que pidas que se borre[\s\S]*copias de seguridad[\s\S]*seis meses/);
    expect(dice(site, 'base')).not.toContain('Google');
  });
  it('con un código de Google lo nombra y deja de decir que no hay cookies', () => {
    const t = dice(con({ ga4Id: 'G-ABC1234' }), 'mensaje');
    expect(t).toContain('Google Analytics');
    expect(t).not.toMatch(/No usa cookies|Google Ads/);
  });
  it('siempre dice por dónde pedir que se borre', () => { for (const e of ['mensaje', 'base'] as const) expect(dice(site, e)).toContain('Escribile a Jenny por mail a jennrojas.makeup@gmail.com o por Instagram a @jennyrojas.makeup'); });
});

describe('M6 · la red de una conexión', () => {
  it('con IPv6 cuenta la red de la casa, no cada dirección', async () => {
    const { network } = await import('@/server/peticion');
    expect(network('190.2.3.4')).toBe('190.2.3.4');
    expect(network('::ffff:190.2.3.4')).toBe('190.2.3.4');
    const casa = ['2800:810:4a1:22:1::9', '2800:810:4a1:22:ffff:1:2:3', '2800:0810:04a1:0022::1'].map(network);
    expect(new Set(casa).size).toBe(1);
    expect(network('2800:810:4a1:23::1')).not.toBe(casa[0]);
    expect(network('::1')).toBe('0:0:0:0');
  });
});

describe('la base en cada despliegue', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
  const hay = async (env: Record<string, string>) => { vi.resetModules(); for (const [k, v] of Object.entries({ DATABASE_URL: 'postgres://x', CONTENIDO: '', ...env })) vi.stubEnv(k, v); return (await import('@/server/env')).hasDatabase(); };
  it('A3 · si el sitio se compiló sin la base, no se la usa: las páginas ya quedaron fijas', async () => {
    expect(await hay({ COMPILADO_CON_BASE: '' })).toBe(false);
    expect(await hay({ COMPILADO_CON_BASE: 'si' })).toBe(true);
  });
  it('una copia de prueba en internet no toca la base de verdad', async () => {
    expect(await hay({ DESPLIEGUE: 'prueba' })).toBe(false);
    expect(await hay({ DESPLIEGUE: 'prueba', BASE_EN_VISTA_PREVIA: 'si' })).toBe(true);
    for (const d of ['produccion', 'local']) expect(await hay({ DESPLIEGUE: d }), d).toBe(true);
  });
  it('la publicada muestra solo fotos con permiso; una de prueba no estrena ninguna', async () => {
    const hasta = async (d: string) => { vi.resetModules(); vi.stubEnv('DESPLIEGUE', d); return (await import('@/server/env')).alcance(); };
    expect([await hasta('produccion'), await hasta('prueba'), await hasta('local'), await hasta('')]).toEqual(['publico', 'enlace', 'todo', 'todo']);
  });
});
