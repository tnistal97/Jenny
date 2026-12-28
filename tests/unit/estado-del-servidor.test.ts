// Los avisos del servidor en el panel: aparecen cuando algo falló o dejó de hacerse, y nunca por las dudas.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { avisosDelServidor } from '@/server/estado-del-servidor';

const HORA = 3_600_000;
let carpeta = '';
let ahora = new Date();
beforeEach(async () => { carpeta = await mkdtemp(join(tmpdir(), 'jenny-estado-')); ahora = new Date(); });
afterEach(() => rm(carpeta, { recursive: true, force: true }));

const anotar = (que: string, resultado: string, horas: number) => writeFile(join(carpeta, `${que}.json`), `${JSON.stringify({ resultado, cuando: new Date(ahora.getTime() - horas * HORA).toISOString(), detalle: 'x' })}\n`);
const titulos = async (cuando = ahora) => (await avisosDelServidor(cuando, carpeta)).map((a) => a.titulo);
const todoBien = () => Promise.all([anotar('copias', 'bien', 5), anotar('restauracion', 'bien', 70), anotar('tareas', 'bien', 9)]);

describe('avisosDelServidor', () => {
  it('en una computadora no dice nada', async () => { expect(await avisosDelServidor(ahora, '')).toEqual([]); });

  it('recién instalado o con todo en orden, tampoco', async () => {
    expect(await titulos()).toEqual([]);
    await todoBien();
    expect(await titulos()).toEqual([]);
  });

  it('avisa lo que falló', async () => {
    await todoBien();
    await Promise.all([anotar('copias', 'mal', 1), anotar('restauracion', 'mal', 1), anotar('tareas', 'mal', 1)]);
    expect(await titulos()).toEqual(['La última copia de seguridad falló', 'La copia de seguridad no pasó la prueba', 'La limpieza de todos los días no se está haciendo']);
  });

  it('avisa lo que dejó de hacerse, aunque nunca se haya anotado', async () => {
    await Promise.all([anotar('copias', 'bien', 49), anotar('restauracion', 'bien', 24 * 16), anotar('tareas', 'bien', 49)]);
    expect(await titulos()).toHaveLength(3);
    await Promise.all(['copias', 'restauracion', 'tareas'].map((q) => rm(join(carpeta, `${q}.json`))));
    expect(await titulos(new Date(ahora.getTime() + 49 * HORA))).toHaveLength(2);
  });

  it('un archivo cortado cuenta como que no está', async () => {
    await todoBien();
    await writeFile(join(carpeta, 'copias.json'), '{"resultado":"bi');
    expect(await titulos()).toEqual([]);
    expect(await titulos(new Date(ahora.getTime() + 49 * HORA))).toContain('Hace más de dos días que no se hace una copia de seguridad');
  });

  it('cuenta un problema del sitio solo mientras es reciente', async () => {
    await todoBien();
    await anotar('salud', 'mal', 1);
    expect(await titulos()).toEqual(['El sitio está teniendo un problema']);
    await anotar('salud', 'bien', 1);
    expect(await titulos()).toEqual(['El sitio tuvo un problema y se recuperó solo']);
    await anotar('salud', 'bien', 80);
    expect(await titulos()).toEqual([]);
  });
});
