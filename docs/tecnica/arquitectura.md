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
| `src/lib/letra.ts`, `encuadre.ts` y `cartel.ts` | Las reglas del diseño: cuánto ocupa cada palabra, qué parte de cada foto se ve y cómo se arma cada fila |
| `src/app/panel/` | El panel |
| `src/app/api/` | Consultas, señales de contacto y las acciones del panel |
| `drizzle/` | Las migraciones. `0001_reglas.sql` tiene las reglas que la base hace cumplir sola |
| `ops/` | El servidor: instalación, publicación, vuelta atrás, copias de seguridad y sus pruebas |
| `showroom/` | Las cuatro propuestas de diseño. Es otro proyecto: no se publica con el sitio |

## Cómo se arma un trabajo nuevo

La identidad es «El crédito es el titular»: **de noche se mira y en papel se escribe**. Negro para los trabajos y las producciones; papel para todo lugar donde alguien consulta. El rojo es uno solo, el nombre de Jenny.

Nadie compone nada a mano. Cada trabajo es una fila con un plano general, su palabra y el maquillaje de cerca. Manda la foto:

- **La palabra** la elige Jenny en el panel, o sale del título. `letra.ts` conoce la métrica de la tipografía, así que cada palabra entra en la cuenta de la fila como si fuera una foto más, sin medir nada en el navegador. Mide dos tercios del alto de las fotos y nunca ocupa más de un tercio de su superficie.
- **Las fotos** se recortan alrededor de la cara (`encuadre.ts`), como mucho un tercio más grandes de lo que se ven nítidas. Jenny la marca en el panel con un toque y ve ahí mismo los recortes, hechos con las mismas cuentas. Sin marcar también sirve: recorta con más aire. El primer plano muestra el rasgo que manda en ese trabajo; si no enseña nada distinto, no va.
- **Con más de nueve trabajos**, cinco van en grande y el resto en una plancha de caras. Las fotos de una ficha se reparten solas en filas (`cartel.ts`).
- **Al entrar a un trabajo,** la foto crece de la fila a la ficha (`@view-transition`, solo CSS). Cada foto grande lleva el nombre de su trabajo, y ese nombre va una sola vez por página: repetido, el navegador cancela la transición.
- **La portada** usa la foto elegida en Inicio si tiene los dos permisos; si no, la mejor de los trabajos que sí los tengan; y si no hay ninguna, el nombre solo, a todo el ancho.

Los iconos y la imagen para compartir se generan con `node scripts/identidad.mjs`; las tipografías recortadas, con `python3 scripts/tipografias.py`. Solo hace falta correrlos si cambia la identidad.

## Las reglas que no dependen de acordarse

- **Las notas de cada maquillaje** (ojos, piel, labios, y sus colores) no salen al público hasta que Jenny las lea. Con el panel las aprueba en cada trabajo; sin él, se anota `notasAprobadas` en `contenido/proyectos.json`.
- **Una foto sin los dos permisos no se publica.** En producción sus archivos ni siquiera se copian; con base, la vista `publishable_photos` es la única puerta de lectura.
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
