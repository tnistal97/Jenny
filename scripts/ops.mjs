// Corre desde cualquier terminal los guiones de ops/ que manejan el sitio publicado:
//   npm run publicar · npm run estado · npm run volver        (con opciones: npm run publicar -- --simular)
// En Windows usa el bash que viene con Git: no suele estar en el PATH, y el «bash» de Windows es otro.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const GUIONES = ['desplegar', 'estado', 'volver'];
const [guion, ...opciones] = process.argv.slice(2);
if (!GUIONES.includes(guion)) { console.error(`Va uno de estos: ${GUIONES.join(', ')}.`); process.exit(2); }

function bash() {
  if (process.platform !== 'win32') return 'bash';
  const git = spawnSync('where', ['git'], { encoding: 'utf8' }).stdout?.split(/\r?\n/)[0] ?? '';
  const lugares = [git && join(dirname(dirname(git)), 'bin', 'bash.exe'), join(process.env.ProgramFiles ?? 'C:/Program Files', 'Git', 'bin', 'bash.exe')];
  const esta = lugares.find((l) => l && existsSync(l));
  if (!esta) { console.error('No se encontró Git para Windows, que trae el bash que hace falta: https://git-scm.com/download/win'); process.exit(2); }
  return esta;
}

const { status, error } = spawnSync(bash(), [`ops/${guion}.sh`, ...opciones], { cwd: resolve(import.meta.dirname, '..'), stdio: 'inherit' });
if (error) console.error(error.message);
process.exit(status ?? 1);
