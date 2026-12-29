# Cómo está hecho

Next.js 16 con React 19 y TypeScript. PostgreSQL con Drizzle. Estilos propios, sin librerías de interfaz. Corre en un servidor propio, detrás de nginx, con la base y las fotos en la misma máquina: [`ops/README.md`](../../ops/README.md). Las razones de cada elección están en `docs/debate/02-decisiones.md`; la de alojarlo en Netlify, que figura ahí y en la investigación, se cambió el 28/12/2026 por decisión de Tomás.

## Dos modos, un solo código

| | Sin base de datos | Con base de datos |
|---|---|---|
| De dónde sale el contenido | De `contenido/`, en el repositorio | De PostgreSQL. Si no responde, las páginas ya armadas siguen en línea |
| Quién edita | Quien programa, con un cambio en el repositorio | Jenny, desde `/panel/` |
| Pedidos de producción | El mensaje armado, para mandar por WhatsApp | Se guardan y se ven en el panel |
| Cookies | Ninguna | Una, propia: de dónde vino la visita |
| Panel | Una página dice que todavía no está prendido | Prendido |

El sitio publicado corre siempre con base. Sin ella alcanza para programar y para las pruebas del sitio.

Las páginas públicas se arman una vez y quedan guardadas: se vuelven a armar cuando Jenny publica algo, y en la primera visita después de cada publicación o reinicio.

## Dónde está cada cosa

| Carpeta | Qué hay |
|---|---|
| `contenido/` | Textos, trabajos, catálogo de fotos con sus permisos y **los originales de respaldo** |
| `src/domain/` | Las reglas del negocio, sin base ni pantallas: formas del contenido, permisos, agenda, mensajes y privacidad |
| `src/server/` | Lo que toca la base, las fotos y las sesiones |
| `src/app/(sitio)/` y `src/components/sitio/` | El sitio público. Los estilos están en `sitio.pcss` (más `base.pcss` y `visor.pcss`) y viajan dentro de la página: ver `Estilos.tsx` |
| `src/lib/encuadre.ts` | Qué parte de cada foto se ve en cada lugar |
| `src/app/panel/` | El panel |
| `src/app/api/` | Consultas, señales de contacto y las acciones del panel |
| `drizzle/` | Las migraciones. `0001_reglas.sql` tiene las reglas que la base hace cumplir sola |
| `ops/` | El servidor: instalación, publicación, vuelta atrás, copias de seguridad y sus pruebas |
| `showroom/` | Las cuatro propuestas del rediseño, descartado. Es otro proyecto: no se publica con el sitio |

## La identidad

Es la de la primera versión: [`recuperacion-del-diseno.md`](../recuperacion-del-diseno.md) dice qué se tomó de ella y en qué no es idéntica. Crema de fondo, tinta para el texto, Playfair Display en los títulos y Jost en el resto. **Las fotos mandan**: nada va encima de una cara.

- **Colores y medidas** están al principio de `sitio.pcss`. Un color nuevo se prueba contra el fondo: las pruebas controlan el contraste.
- **Cada trabajo** se ve en vertical, 4/5, salvo el primero de Inicio, que va grande. El recorte usa el punto que Jenny marca en la foto; sin marcarlo, el centro.
- **Las categorías** salen de los trabajos: una sin trabajos no se muestra.
- **Lo que aparece al bajar** (`Aparece.tsx`) arranca visible y se esconde solo si hay JavaScript y nadie pidió menos movimiento. Si algo falla, se ve todo.
- **Los textos** se editan en el panel. Lo que va entre asteriscos sale en cursiva: `*firma*`.

Los iconos y la imagen para compartir se generan con `node scripts/identidad.mjs`. Solo hace falta correrlo si cambia la identidad.

## Las reglas que no dependen de acordarse

- **Las notas de cada maquillaje** (ojos, piel, labios, y sus colores) no salen al público hasta que Jenny las lea. Con el panel las aprueba en cada trabajo; sin él, se anota `notasAprobadas` en `contenido/proyectos.json`.
- **Una foto sin los dos permisos no se publica**, salvo las de la primera versión, que siguen por una decisión anotada (`permiso.decision` en el catálogo, `owner_decision` en la base). Nunca figura como permiso, y un «no» o retirarla la anulan para siempre. En producción, los archivos de las demás ni siquiera se copian; con base, la vista `publishable_photos` es la única puerta de lectura.
- **Cada foto se prepara en un proceso aparte** (`src/server/fotos/taller.ts`), de a una: devuelve la memoria al terminar, se corta si se cuelga y no recibe la base ni las claves.
- **«Retirar ya»** borra los archivos públicos y deja la dirección en 404 en ese momento. Queda la foto base, privada.
- **Un crédito sin confirmar no sale del panel.** `buildSite()` arma lo que ve el público: lo que no entra ahí no puede salir.
- **Una foto con plazo provisorio** se muestra hasta 30 días y nunca en la portada. Al vencer desaparece sola esa misma noche. Solo existe con el panel: sin base nadie lo haría cumplir, así que en el sitio publicado no vale.
- **La dirección de una foto sigue la misma regla que las páginas:** con un «no», con el plazo vencido o sin permiso, `/media/…` da 404 para cualquiera que no tenga la sesión del panel abierta.
- **El paquete no se arma** si en él viaja con dirección pública una foto sin permiso, o si no hay forma de escribirle a Jenny (`npm run listo`). Tener pocos trabajos solo avisa: nunca puede trabar que se saque una foto.
- **Dos trabajos confirmados no se superponen**: lo impide la base, aunque se guarden a la vez.
- **Un testimonio sin constancia no se publica**, tampoco escribiendo directo en la base.

## Seguridad

- Sin contraseñas de fábrica ni claves en el código. Ninguna variable empieza con `NEXT_PUBLIC_`.
- Ingreso con contraseña de 12 caracteres o más (scrypt) y un segundo paso obligatorio con los códigos del iPhone. Las invitaciones se usan una vez y vencen a las 72 horas; la clave va después de `#`, así que no queda en los registros.
- Sesiones de 30 días sin uso y 90 como máximo, que se pueden ver y cerrar desde el panel.
- Límites de intentos por conexión (con IPv6, por red) y por cuenta, y un tope general de pedidos por hora: lo que lo pasa va con las sospechosas y no hace sonar el teléfono.
- Las direcciones inventadas van todas a una misma página de «no está»: no se arma ni se guarda una por cada una.
- Solo la copia publicada usa la base de verdad: qué copia es se decide al compilar (`APP_ENV`), y una de prueba no la lee ni la escribe aunque tenga la conexión.
- El servidor de la aplicación no se alcanza desde internet: escucha en la propia máquina, detrás de nginx, con un usuario sin permisos, tope de memoria y casi todo el disco fuera de su vista.
- Rol `soporte`: mantiene el sitio y no ve consultas ni agenda. Sí ve las constancias de permiso de las fotos, que pueden nombrar a alguien: las necesita para resolver un reclamo. Dárselo solo a quien mantiene el sitio.
- El panel lleva una política de contenido estricta con permiso por respuesta. El sitio público, una política fija: al ser estático no puede llevar un permiso distinto por visita. Los textos editables se dibujan siempre como texto.
- Los registros de error no guardan nombres, teléfonos ni mensajes: se le saca a cada error de la base lo que traía la consulta (`src/db/client.ts`).
- Los datos de una consulta que no avanzó se borran a los doce meses. Desde el panel se puede borrar a una persona cuando lo pida.

## Pruebas

| Comando | Qué controla |
|---|---|
| `npm test` | Mensajes, formularios, contenido, permisos y redirecciones |
| `npm run test:integracion` | Contra un PostgreSQL de verdad: acceso, publicación, retiro de fotos, consultas y agenda |
| `npm run test:e2e` | El sitio en Chromium, a tamaño de celular y de escritorio |
| `npm run test:e2e:panel` | El panel entero desde un celular, con su propia base: ingreso, trabajos, fotos, consultas, agenda, copias y accesibilidad de cada pantalla |
| `bash ops/pruebas/probar.sh` y `node ops/pruebas/probar-paquete.mjs` | Los guiones del servidor y el paquete tal como se sube: [`ops/README.md`](../../ops/README.md#cómo-se-prueba) |
| `npm run typecheck` y `npm run lint` | Tipos y estilo |

Para las de integración sin instalar nada: el comando levanta su propio PostgreSQL. Si ya hay uno, `TEST_DATABASE_URL=postgres://…`.  Las del panel usan `E2E_DATABASE_URL`: el nombre de la base tiene que contener «e2e», porque la borran y la crean de nuevo.
