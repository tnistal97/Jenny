// Le pide a la aplicación la tarea diaria (POST /api/tareas/diaria/): vencer los plazos de las fotos, borrar los datos que
// cumplieron su tiempo y renovar las páginas. La corre jennymakeup-diaria.timer apenas pasa la medianoche.
//
// Habla con la aplicación por adentro del servidor: desde internet esa dirección no existe. La clave sale de APP_SECRET, igual que
// en src/server/peticion.ts: no hay otra que guardar.
import { createHmac } from 'node:crypto';

const { APP_SECRET, PORT = '3300' } = process.env;
const INTENTOS = Number(process.env.JEN_INTENTOS ?? 8);
const ESPERA = Number(process.env.JEN_ESPERA ?? 30) * 1000;
if (!APP_SECRET) throw new Error('Falta APP_SECRET: ¿se leyó app.env?');
const authorization = `Bearer ${createHmac('sha256', APP_SECRET).update('tarea-diaria').digest('base64url')}`;

for (let intento = 1; ; intento += 1) {
  let motivo;
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/api/tareas/diaria/`, { method: 'POST', headers: { authorization }, signal: AbortSignal.timeout(120_000) });
    const texto = await r.text();
    if (r.ok) { console.log(`Tarea diaria hecha: ${texto.slice(0, 300)}`); break; }
    motivo = `respondió ${r.status}`;
  } catch (error) {
    motivo = String(error.cause?.code ?? error.name);
  }
  // Puede estar reiniciando, por ejemplo en medio de una publicación: se insiste unos minutos.
  if (intento >= INTENTOS) { console.error(`No se pudo hacer la tarea diaria después de ${intento} intentos: ${motivo}.`); process.exitCode = 1; break; }
  console.log(`Intento ${intento}: ${motivo}. Se prueba de nuevo.`);
  await new Promise((seguir) => setTimeout(seguir, ESPERA));
}
