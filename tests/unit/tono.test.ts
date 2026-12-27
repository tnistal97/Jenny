import { describe, expect, it } from 'vitest';
import { tonoDe } from '@/lib/panel/tono';

const pixeles = (...px: Array<[number, number, number]>) => px.flatMap(([r, g, b]) => [r, g, b, 255]);
describe('el tono medido en la foto', () => {
  it('ignora un brillo y una sombra sueltos', () => {
    const piel: Array<[number, number, number]> = Array.from({ length: 8 }, () => [190, 120, 104]);
    expect(tonoDe(pixeles([255, 255, 255], ...piel, [0, 0, 0]))).toBe('#be7868');
  });
  it('con un solo píxel, es ese', () => { expect(tonoDe(pixeles([10, 20, 30]))).toBe('#0a141e'); });
});
