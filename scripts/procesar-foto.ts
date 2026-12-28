// Prepara una foto y termina. Lo lanza src/server/fotos/taller.ts, un proceso por pedido, para que la memoria vuelva entera al sistema.
//   entra   argv[2]: el pedido en JSON; por la entrada, el archivo
//   sale    el resultado, con la serialización de V8: lleva los archivos tal cual
import { writeFileSync } from 'node:fs';
import { serialize } from 'node:v8';
import { buildMaster, renderShare, renderThumbnail, renderView } from '../src/server/fotos/procesar';
import type { Pedido } from '../src/server/fotos/taller';

// Si falta memoria, que el sistema corte este proceso y no el sitio.
try { writeFileSync('/proc/self/oom_score_adj', '1000'); } catch { /* no es Linux */ }

const partes: Buffer[] = [];
for await (const parte of process.stdin) partes.push(parte as Buffer);
const datos = Buffer.concat(partes);
partes.length = 0;

const pedido = JSON.parse(process.argv[2] ?? '{}') as Pedido;
const resultado = pedido.tarea === 'base' ? await buildMaster(datos)
  : pedido.tarea === 'vista' ? await renderView(datos, pedido.crop)
  : pedido.tarea === 'compartir' ? await renderShare(datos, pedido.focal, pedido.dentro)
  : pedido.tarea === 'miniatura' ? await renderThumbnail(datos)
  : undefined;
if (resultado === undefined) throw new Error('pedido desconocido');
await new Promise<void>((listo, mal) => process.stdout.write(serialize(resultado), (e) => (e ? mal(e) : listo())));
process.exit(0);
