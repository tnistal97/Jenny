// Crea (o busca) a una persona del panel e imprime el enlace de un solo uso para que elija su contraseña.
// Sirve para el alta y para cuando se la olvida. Nadie más que ella llega a conocer la contraseña.
//   npm run admin:invitar -- --email=jenny@example.com --nombre="Jenny"
//   npm run admin:invitar -- --email=jenny@example.com --nombre="Jenny" --apagar-segundo-factor
// La segunda forma es para cuando perdió el teléfono con los códigos: apaga el segundo paso y cierra sus sesiones.
// En el servidor corre empaquetado (esbuild, --conditions=react-server), sin instalar dependencias.
import { closeDb } from '../src/db/client';
import { env } from '../src/server/env';
import { INVITE_HOURS, inviteUser } from '../src/server/usuarios';

const valor = (nombre: string) => process.argv.find((a) => a.startsWith(`--${nombre}=`))?.slice(nombre.length + 3).trim();
const email = valor('email');
const name = valor('nombre');
// `soporte` mantiene el sitio y no ve consultas ni agenda.
const role = valor('rol') ?? 'duena';

if (!email || !name || (role !== 'duena' && role !== 'soporte')) {
  console.error('Uso: npm run admin:invitar -- --email=persona@dominio.com --nombre="Nombre" [--rol=duena|soporte]');
  console.error('Conviene un mail que no esté publicado: quien lo conozca puede trabar por un rato el ingreso desde un equipo nuevo.');
  process.exit(2);
}

let salida = 0;
try {
  const resetSecondFactor = process.argv.includes('--apagar-segundo-factor');
  const r = await inviteUser(null, { email, name, role }, { resetSecondFactor });
  if (r.ok) {
    console.log(role === 'duena' ? 'Va a poder ver y cambiar todo, también las consultas.' : 'Va a mantener el sitio, sin ver consultas ni agenda.');
    console.log(`Enlace para ${name} (vale ${INVITE_HOURS} horas y se usa una sola vez):`);
    console.log(`${env().SITE_URL}${r.data.path}`);
    if (resetSecondFactor) console.log('El segundo paso quedó apagado y sus sesiones, cerradas. Puede volver a activarlo desde el panel.');
  } else {
    console.error([r.message, ...Object.values(r.fields ?? {})].join(' '));
    salida = 1;
  }
} finally {
  await closeDb();
}
process.exit(salida);
