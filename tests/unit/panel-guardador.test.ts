// La pieza que guarda sola: es la que decide si algo que escribió Jenny se pierde o no.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fail, ok, type Result } from '@/domain/resultado';
import { Guardador } from '@/lib/panel/guardador';

interface Datos { titulo: string }
const corte = fail('sin_conexion', 'No hay conexión.');

/** Un servidor de mentira: guarda lo que recibe y contesta cuando se le dice. */
function armar(respuestas: Array<Result<number>> = []) {
  const recibido: string[] = [];
  let contestar: (() => void) | null = null;
  let aMano = false;
  const opciones = {
    inicial: { titulo: 'Uno' },
    guardar: vi.fn(async (v: Datos): Promise<Result<number>> => {
      recibido.push(v.titulo);
      if (aMano) await new Promise<void>((seguir) => { contestar = seguir; });
      return respuestas.shift() ?? ok(recibido.length);
    }),
  };
  return { g: new Guardador<Datos, number>(opciones), opciones, recibido, esperarSeña: () => { aMano = true; }, contestar: () => contestar?.() };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('guardar solo', () => {
  test('dos segundos después de la última letra, una sola vez', async () => {
    const { g, recibido } = armar();
    for (const t of ['D', 'Do', 'Dos']) { g.cambiar({ titulo: t }); await vi.advanceTimersByTimeAsync(700); }
    expect(recibido).toEqual([]);
    await vi.advanceTimersByTimeAsync(1_300);
    expect(recibido).toEqual(['Dos']);
    expect(g.leer().estado).toBe('guardado');
  });

  test('lo que se escribe mientras guarda va después, nunca a la vez', async () => {
    const { g, recibido, esperarSeña, contestar } = armar();
    esperarSeña();
    g.cambiar({ titulo: 'Dos' });
    await vi.advanceTimersByTimeAsync(2_000);
    g.cambiar({ titulo: 'Tres' });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(recibido).toEqual(['Dos']);
    contestar();
    await vi.advanceTimersByTimeAsync(0);
    expect(recibido).toEqual(['Dos', 'Tres']);
    expect(g.leer().estado).toBe('guardando');
    contestar();
    await vi.advanceTimersByTimeAsync(0);
    expect(g.leer()).toMatchObject({ estado: 'guardado', valor: { titulo: 'Tres' } });
  });

  test('sin conexión lo dice, conserva lo escrito y reintenta', async () => {
    const { g, recibido } = armar([corte, corte]);
    g.cambiar({ titulo: 'Dos' });
    await vi.advanceTimersByTimeAsync(2_000);
    expect(g.leer()).toMatchObject({ estado: 'sin_conexion', valor: { titulo: 'Dos' } });
    await vi.advanceTimersByTimeAsync(2_000 + 4_000);
    expect(recibido).toEqual(['Dos', 'Dos', 'Dos']);
    expect(g.leer().estado).toBe('guardado');
  });

  test('un error que ella tiene que corregir no se repite solo', async () => {
    const { g, recibido } = armar([fail('validacion', 'Revisá el título.', { titulo: 'Es largo.' })]);
    g.cambiar({ titulo: 'Dos' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(recibido).toEqual(['Dos']);
    expect(g.leer()).toMatchObject({ estado: 'mal', falla: { fields: { titulo: 'Es largo.' } } });
    expect(await g.guardarYa()).toBe(true);
  });

  test('guardar ya espera lo que está en camino y manda lo último', async () => {
    const { g, recibido } = armar();
    g.cambiar({ titulo: 'Dos' });
    const listo = g.guardarYa();
    g.cambiar({ titulo: 'Tres' });
    expect(await listo).toBe(true);
    expect(recibido.at(-1)).toBe('Tres');
    expect(g.sinGuardar).toBe(false);
  });
});

describe('cuando la página se vuelve a dibujar', () => {
  test('una copia vieja no pisa lo recién guardado', async () => {
    const { g, opciones } = armar();
    g.cambiar({ titulo: 'Dos' });
    await g.guardarYa();
    // El navegador volvió a mostrar la pantalla como estaba antes de guardar.
    g.configurar({ ...opciones, inicial: { titulo: 'Uno' } });
    expect(g.leer().valor.titulo).toBe('Dos');
  });

  test('lo que cambió en otro lado se toma, salvo que esté escribiendo', async () => {
    const { g, opciones } = armar();
    g.configurar({ ...opciones, inicial: { titulo: 'De la tablet' } });
    expect(g.leer().valor.titulo).toBe('De la tablet');
    g.cambiar({ titulo: 'Del teléfono' });
    g.configurar({ ...opciones, inicial: { titulo: 'Otra de la tablet' } });
    expect(g.leer().valor.titulo).toBe('Del teléfono');
  });

  test('que el servidor recorte un espacio no le mueve el texto', async () => {
    const { g, opciones } = armar();
    g.cambiar({ titulo: 'Mujer con ' });
    await g.guardarYa();
    g.configurar({ ...opciones, inicial: { titulo: 'Mujer con' } });
    expect(g.leer().valor.titulo).toBe('Mujer con ');
  });
});
