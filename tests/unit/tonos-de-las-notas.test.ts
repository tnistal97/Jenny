import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import catalogo from '@contenido/fotos/catalogo.json';
import datos from '@contenido/proyectos.json';
import { tonoDe } from '@/lib/panel/tono';

// La ficha de cada trabajo dice que los colores están medidos en la foto, en el punto marcado. Esto lo comprueba.
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const distancia = (a: string, b: string) => { const [x, y] = [rgb(a), rgb(b)]; return Math.hypot(...x.map((v, i) => v - y[i]!)); };

describe('los tonos de las notas', () => {
  it('salen del punto que marcan', async () => {
    for (const p of datos.proyectos.filter((x) => x.respaldo !== 'ninguno')) for (const n of p.notas.filter((x) => x.tono)) {
      const foto = (catalogo as Array<{ id: string; archivo: string; rotar?: number }>).find((x) => x.id === n.foto.toLowerCase())!;
      const cara = (datos.fotos as unknown as Record<string, { cara: number[] }>)[n.foto]!.cara[2]!;
      const base = sharp(await readFile(`contenido/fotos/originales/${foto.archivo}`)).rotate(foto.rotar ?? 0).toColourspace('srgb');
      const { data, info } = await base.toBuffer({ resolveWithObject: true });
      const lado = Math.max(5, Math.round(cara * info.width * 0.03));
      const zona = { left: Math.round(n.punto[0]! * info.width - lado / 2), top: Math.round(n.punto[1]! * info.height - lado / 2), width: lado, height: lado };
      const medido = tonoDe(await sharp(data).extract(zona).ensureAlpha().raw().toBuffer());
      expect(distancia(medido, n.tono!), `${p.slug}, ${n.rasgo}: dice ${n.tono} y en la foto hay ${medido}`).toBeLessThan(26);
    }
  }, 30_000);
});
