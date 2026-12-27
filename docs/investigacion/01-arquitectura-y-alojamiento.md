# 01 · Arquitectura y alojamiento

> **Informe de la primera ronda.** Se conserva como lo entregó cada especialista. Lo que cambió después está en [`docs/debate/02-decisiones.md`](../debate/02-decisiones.md).

Especialista en auditoría técnica y arquitectura · 27/12/2026 · Para que decidan la coordinación y Tomás. La sección 7 es para Tomás.

**Cómo leerlo.** *[Probado]*: lo corrí en esta sesión con una aplicación mínima (páginas estáticas, panel y subida de fotos), Next 16.5.3 y el adaptador de Netlify 5.16.13, los vigentes, sin salir de esta máquina. *[Estimado]*: cuenta mía. Los números llevan enlace; las páginas de Netlify no abren desde acá, así que salen del buscador. Los límites técnicos los crucé con el [repositorio oficial de Netlify](https://github.com/netlify/context-and-tools), que sí abre (versión del 18/12/2026). **Nada corrió en Netlify de verdad.**

## En diez líneas

1. **La hipótesis se sostiene con un cambio:** la base va en Neon, no en la base propia de Netlify.
2. **Conviene salir en dos pasos.** Primero el sitio público, sin base y sin ninguna clave. Después, el panel. Así el lanzamiento no espera a la parte más difícil.
3. **Costo por mes:** $0 sin publicidad, USD 9 (unos $19.400) con anuncios, y entre USD 9 y 14 creciendo. El dominio, $8.500 por año.
4. **Lo caro no son las visitas, son los despliegues:** cada uno gasta 15 créditos y el plan gratis trae 300 por mes.
5. **Sin créditos, Netlify apaga todos los sitios de la cuenta** hasta el mes siguiente. Con anuncios prendidos hace falta un plan pago.
6. **Un CMS que guarda en git gasta un despliegue por edición.** Con veinte ediciones se acaba el plan gratis.
7. **Una foto de iPhone puede no entrar en un pedido:** el tope real es 4,5 MB, y la base nueva hoy acepta 5.
8. **Contar cada vista en la base la mantiene despierta.** Con 12.000 visitas agota el plan gratis de Neon, y se cortan el panel y las consultas.
9. Hay nueve cosas para corregir en la base nueva antes del primer despliegue (sección 6).
10. La vista previa es pública para quien tenga el enlace, y puede quedar esperando que Tomás la apruebe.

## 1. Qué intenté derribar y qué quedó en pie

| Afirmación | Resultado | Cómo lo comprobé |
|---|---|---|
| Se arma entera sin ninguna clave | ✅ | `netlify build` sin red, en contexto de vista previa *[Probado]* |
| Páginas estáticas que se renuevan al guardar | ✅ | Con la función aislada, como en producción *[Probado]*. Con `max`, la primera visita ve lo anterior y la segunda, lo nuevo. Con `expire: 0` se ve enseguida, pero sin base da **error 500**. `sitio.ts` ya usa cada una donde va. **Falta un control:** si la base no responde al rearmar con `max`, la página vieja queda guardada como nueva hasta la próxima publicación. El panel tiene que comprobar que el cambio se ve, no solo visitar la página |
| Un enlace con `utm` o `fbclid` no saltea la caché | ✅ | Misma página guardada *[Probado]* |
| `sharp` anda en una función | ✅ | Entra en el paquete (60 MB). Cada vista de una foto de 12 MP lleva 5,3 s de procesador *[Probado]*; en una función chica, unos 11 *[Estimado]*, con tope de 60. **Una vista por pedido**: la foto y cuatro recortes juntos rozan el tope |
| `proxy.ts` | 🟡 | En Linux se empaqueta, y la función pone el permiso en todos los scripts si la política llega en el pedido *[Probado]*. Hay dos fallas abiertas al empaquetar ([3562](https://github.com/opennextjs/opennextjs-netlify/issues/3562), [3575](https://github.com/opennextjs/opennextjs-netlify/issues/3575)), con informes en Windows: se publica por GitHub, **nunca desde la PC de Tomás**. Solo en `/panel`: en el sitio [obligaría a armar cada visita](https://nextjs.org/docs/app/guides/content-security-policy) |
| Una foto de 12 MP entra en un pedido | ❌ | El tope es [6 MB, 4,5 en archivos](https://docs.netlify.com/build/functions/configuration/), y un JPEG de 12 MP pesa [de 3 a 6](https://shoots.page/guides/how-many-mb-is-a-photo/). Se achica en el celular o se manda en partes |
| PostgreSQL con Drizzle | ✅ | Netlify mismo dice que [Blobs no es una base](https://github.com/netlify/context-and-tools/blob/main/skills/netlify-blobs/SKILL.md). Dónde ponerla: sección 4 |
| Dos controladores de fotos | 🟡 | Sirven para desarrollar y para irse. No para prometer dos alojamientos: solo se prueba el que se usa |
| `netlify serve` alcanza para probar | ❌ | Con `max` **nunca** muestra el cambio, porque carga dos copias de Next *[Probado]*. La publicación se prueba en una vista previa real |

## 2. Precios y límites vigentes

| Netlify | Gratis | Personal | Pro |
|---|---|---|---|
| [Precio por mes](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) | $0 | USD 9 | USD 20 |
| Créditos por mes | 300 | 1.000 | 3.000 |
| [Cuando se acaban](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/billing-faq-for-credit-based-plans/) | Se apaga todo hasta el mes siguiente o hasta pagar | [500 más por USD 5](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/configure-auto-recharge/), si se activa la recarga | 1.500 más por USD 10 |
| Personas en la cuenta | 1 | 1 | Sin límite |
| [Contraseña en vistas previas](https://github.com/netlify/context-and-tools/blob/main/skills/netlify-access-control/SKILL.md) | No | No | Sí |

**Qué gasta** ([tarifas desde abril de 2026](https://www.netlify.com/changelog/2026-04-14-pricing-updates-april-2026/)): publicar, 15 créditos; vista previa o volver atrás, 0; un GB de tráfico, 20; 10.000 pedidos, 2; una hora de función de 1 GB, 10; formularios de Netlify, 0. El plan gratis [permite uso comercial](https://www.netlify.com/pricing/pro-vs-free/). No encontré cómo ponerle un tope a la recarga automática.

**Si la cuenta es anterior al 4/9/2025** sigue con el [plan viejo](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-legacy-plans/legacy-pricing-plans/): 100 GB y 300 minutos de compilación por mes, sin costo por despliegue. Es mejor para nosotros, y **el cambio al nuevo no tiene vuelta**. `[A confirmar con Tomás: qué plan figura en «Usage & billing» y qué otros sitios comparten la cuenta]`

| Límite | Valor |
|---|---|
| [Duración de una función](https://docs.netlify.com/build/functions/configuration/) | 60 s; programada, 30 s; en segundo plano, 15 min pero recibe 256 KB |
| [Memoria y región](https://github.com/netlify/context-and-tools/blob/main/skills/netlify-functions/SKILL.md) | 1 GB en Ohio. Más memoria o San Pablo, solo en Pro. No molesta: las páginas salen de la red de Netlify, que [incluye San Pablo](https://answers.netlify.com/t/is-there-a-list-of-where-netlifys-cdn-pops-are-located/855/2) |
| [Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/) | 5 GB por archivo. **Sigue en beta y sin precio publicado.** Producción y vistas previas comparten el mismo almacén |
| [Caché](https://github.com/netlify/context-and-tools/blob/main/skills/netlify-caching/SKILL.md) | Se vacía en cada publicación. La misma etiqueta se purga hasta dos veces cada 5 s |
| [Despliegues viejos](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/) | Se borran a los 30 días (90 en planes pagos) |

## 3. Las cuatro alternativas

| | (a) Netlify + Sanity | **(b) Netlify + Neon + Blobs + panel propio** | (c) Servidor propio nuevo | (d) El servidor de Makeup by Ana |
|---|---|---|---|---|
| Costo mensual | $0; [USD 15 por persona](https://www.sanity.io/pricing) en el plan pago | $0 | [USD 6,49 pagando 24 meses; renueva a 11,99](https://host-compass.com/en/blog/hostinger-vps-pricing), según un comparador | Nada extra: ya se paga |
| Subir desde el iPhone | Directo a Sanity, sin tope práctico | Achicada, de a una | Hasta 25 MB | Hasta 25 MB |
| Permisos y consultas | ❌ En el plan gratis [los datos son públicos](https://www.sanity.io/pricing) | ✅ | ✅ | ✅ |
| Vista previa por pull request | ✅ | ✅ | ❌ | ❌ |
| Quién parcha | Sanity el panel, nosotros el sitio | Nosotros el código, Netlify el servidor | Nosotros todo | Nosotros todo, en una máquina con otros dos negocios |
| Si se cae | [Pasado el cupo corta las lecturas](https://www.sanity.io/docs/help/understanding-quotas); lo ya armado sigue | El sitio sigue; el panel, no | Se cae todo | Se caen los tres |
| Falta hacer | Esquemas y dónde guardar permisos | Las pantallas del panel | Pantallas y servidor | Pantallas, dominio y rehacer `ops/`, escrito para un solo sitio (`instalar.sh:21-43`) |

**Elijo (b).** El sitio ya vive en Netlify, no hay un dominio confirmado, y (d) rompe el pedido de que cada proyecto sea independiente. **(a) es la salida si nadie va a mantener el código:** cuesta lo mismo y trae el panel hecho, pero los permisos de las fotos tendrían que vivir en otro lado.

Otras que miré:
- **Decap y los que guardan en git:** cada edición es un despliegue, 15 créditos. Y su ingreso para quien no usa GitHub dependía de un servicio [dado de baja](https://answers.netlify.com/t/netlify-identity-is-staying-feb-2026-reversal-what-changed-whos-affected-and-how-to-proceed/162733).
- **Storyblok:** gratis para una persona; el plan siguiente cuesta [USD 99](https://www.storyblok.com/pricing).
- **Payload:** la rival más seria. Se instala dentro del mismo Next 16, usa PostgreSQL y trae panel en castellano, borradores y versiones. En contra: 386 paquetes contra 96 *[Probado]* y [ningún adaptador para Netlify Blobs](https://payloadcms.com/docs/upload/storage-adapters), así que suma otro proveedor para las fotos.
- **Netlify Server:** [todavía no corre Next.js](https://docs.netlify.com/build/server/). **Vercel:** el plan gratis [no admite uso comercial](https://community.vercel.com/t/question-about-commercial-usage/23321); el pago, [USD 20](https://vercel.com/pricing).

## 4. Dónde va la base

| | Netlify Database, [general desde abril](https://www.netlify.com/changelog/2026-04-28-netlify-database/) | **Neon** | Supabase |
|---|---|---|---|
| Plan gratis | [48 horas despierta](https://docs.netlify.com/build/data-and-storage/netlify-database/billing-and-usage/), y cada una gasta 10 créditos | [100 CU-hora: 400 horas al tamaño mínimo](https://neon.com/faqs/free-plan-limits-and-quotas); 1 GB; no toca los créditos | [500 MB](https://supabase.com/pricing) |
| Sin uso | Se duerme a los 5 min y [despierta sola](https://docs.netlify.com/build/data-and-storage/netlify-database/configure-sleep-on-inactivity/) | Igual. [No pausa ni borra proyectos](https://neon.com/faqs/does-neon-pause-inactive-projects) | [**Se pausa a la semana**](https://supabase.com/kb/faqs/platform/free-project-pausing) y hay que reactivarla a mano |
| Vistas previas | [**Copia los datos reales** a cada una, con enlace público](https://github.com/netlify/context-and-tools/blob/main/skills/netlify-database/references/operational-footguns.md). No encontré cómo apagarlo | Nada, si no se configura | Nada |
| Copias | 1 día | 6 horas y una instantánea | Sin confirmar |
| Planes de Netlify | Solo por créditos | Cualquiera | Cualquiera |
| Veredicto | No | **Sí** | No: cuanto mejor anda la caché, menos se usa la base y antes se pausa |

**No instalar `@netlify/database`:** con solo estar en el proyecto [crea una base al desplegar](https://github.com/netlify/context-and-tools/blob/main/skills/netlify-database/SKILL.md).

**Lo que la mantiene despierta.** Cada uso suelto la deja prendida cinco minutos. Horas por mes *[Estimado]*:

| Visitas por mes | Guardando cada vista | Solo contactos, consultas y 10 h de panel |
|---|---|---|
| 1.000 | 105 h: 26 CU-hora en Neon, o 1.050 créditos en Netlify | 15 h: 4 CU-hora, o 150 créditos |
| 3.000 | 258 h: 64 CU-hora, o 2.580 créditos | 25 h: 6 CU-hora, o 250 créditos |
| 12.000 | 500 h: 125 CU-hora. **Se corta hasta el mes siguiente, con panel y consultas incluidos** | 67 h: 17 CU-hora, o 670 créditos |

**Regla:** ninguna página pública consulta la base cuando alguien la visita. Todas leen el contenido guardado por etiqueta, también las direcciones que no existen: los robots prueban direcciones inventadas todo el día.

## 5. Costo mensual en tres escenarios

Supuestos: 2,5 MB y 40 pedidos por visita, Neon gratis y sin guardar vistas *[Estimado]*. Dólar tarjeta a [$2.151,50](https://www.ambito.com/finanzas/dolar-hoy-cuanto-cotiza-este-domingo-27-diciembre-n6359945) el 27/12/2026: incluye un 30 % que [algunas personas pueden recuperar](https://www.mdzol.com/sociedad/2026/12/24/arca-devuelve-el-30-por-compras-en-el-exterior-quienes-podran-recuperar-el-dinero-2004492.html). El banco puede sumar 21 % de IVA; no lo pude confirmar.

| | Sin publicidad | Publicidad moderada | Creciendo |
|---|---|---|---|
| Visitas por mes | 1.000 | 3.000 | 12.000 |
| Créditos: tráfico + pedidos + funciones | 63 | 180 | 705 |
| Créditos: publicaciones de código | 60 (cuatro) | 60 (cuatro) | 90 (seis) |
| **Total de créditos** | **123** | **240** | **795** |
| Plan | Gratis | Personal, con recarga activada | Personal; Pro si entran más personas |
| **Dólares** | **0** | **9** | **9 a 14** (Pro: 20) |
| **Pesos** | **$0** | **$19.400** | **$19.400 a $30.100** (Pro: $43.000) |

- **Dominio aparte:** [$8.500 por año](https://nic.ar/es/dominios/aranceles) un `.com.ar`.
- **Con anuncios, 240 créditos entrarían en el plan gratis.** No lo recomiendo: una historia que se comparta agota el resto, el sitio se apaga y los anuncios siguen cobrando.
- **El mes caro es el del lanzamiento:** veinte publicaciones se llevan los 300 créditos. Se juntan los cambios en una sola.
- **Cada visita cuesta alrededor de $1,25.** Con el sitio actual, que pesa casi el doble en una sola página, costaría más de tres veces eso.

## 6. Qué corregir en la base nueva antes del primer despliegue

Leído en la rama `base/sitio` (`fc4631d`).

| # | Dónde | Problema | Corrección |
|---|---|---|---|
| 1 | `src/server/fotos/procesar.ts:13` | Acepta 5 MB. Entre 4,5 y 5, Netlify corta antes y Jenny ve un error sin explicación | Tope de 4 MB; el celular baja la calidad hasta entrar |
| 2 | `src/server/env.ts:26,33`, `fotos/almacen.ts:66`, `peticion.ts:7` | Deciden con `CONTEXT` y `NETLIFY` mientras corren. Para las funciones [solo encontré documentadas](https://docs.netlify.com/build/functions/environment-variables/) `SITE_ID` y `SITE_NAME`. Si las otras faltan, una página rearmada sale con `noindex` y dirección `localhost`, y las fotos van a un disco que se borra | Fijarlas al compilar con `env` en `next.config.ts`. Así llegan aunque falten después *[Probado]* |
| 3 | `src/db/client.ts:21` | `statement_timeout` viaja al abrir la conexión, y varios proyectos informan que [la conexión agrupada de Neon lo rechaza](https://github.com/lucasdpr/api-oms-csn/pull/68) | Quitarlo de ahí y fijarlo en la base: `alter role … set statement_timeout = '15s'` |
| 4 | `src/server/fotos/almacen.ts:53` | Un solo almacén `fotos`: una prueba en una vista previa puede borrar fotos reales | Otro nombre fuera de producción |
| 5 | `src/server/env.ts:21` | Sin `DATABASE_URL` muestra la semilla, también en producción. Un descuido al configurar reviviría una foto retirada | Variable `CONTENIDO=base`: con ella y sin conexión, la compilación falla |
| 6 | `next.config.ts:48` | La caché larga de `/fotos/*` no llega: el adaptador [solo traslada la de `/_next/static`](https://github.com/opennextjs/opennextjs-netlify/blob/main/src/build/content/static.ts) | Regla en `netlify.toml` |
| 7 | `next.config.ts` | Falta `trailingSlash: true`: cambiarían todas las direcciones actuales | Agregarlo |
| 8 | `netlify.toml:3-7` | Publica `out` y usa Node 20, vencido | El archivo de la sección 7 |
| 9 | `src/db/schema.ts:340` | `site_events` guarda vistas: sección 4 | Solo toques de contacto |

## 7. Configuración, paso a paso

**Hoy, antes de tocar nada** (Tomás)
1. En Netlify, **Usage & billing**: anotá el plan, los créditos usados y si hay otros sitios en la cuenta.
2. En el sitio, **Deploys** → el publicado → **Download**. Guardá el ZIP: es la vuelta atrás más simple.
3. En cada equipo donde alguien usó el panel viejo: `/admin/` → **Exportar**, y mandá el archivo.

**Paso 1: el sitio público, sin claves**
1. Se abre el pull request. Netlify arma sola la vista previa, sin gastar créditos de despliegue. Si dice **Pending approval**, es porque el repositorio es privado y [el autor de los cambios no es de tu cuenta](https://docs.netlify.com/deploy/deploy-overview/): entrá a **Deploys**, **Start approval process**, y asocialo a tu usuario.
2. Este es el `netlify.toml` nuevo. Lo probé en los tres casos: producción sin base, producción con base y vista previa.

```toml
[build]
  command = "npm run build"
  publish = ".next"

[build.environment]
  NODE_VERSION = "24"

# Solo producción tiene base: primero las migraciones, con la conexión directa, y después la compilación.
[context.production]
  command = "if [ \"$CONTENIDO\" = base ]; then DATABASE_URL=\"$DATABASE_URL_DIRECTA\" npm run db:migrate; fi && npm run build"

# Valen para los archivos estáticos. Las cabeceras de las páginas van en next.config.ts.
[[headers]]
  for = "/fotos/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"
    X-Content-Type-Options = "nosniff"
```

3. Aprobás, se integra a `main` y Netlify publica. No hace falta cargar ninguna variable.

**Paso 2: el panel**
1. En [neon.com](https://neon.com), con un correo de Jenny: proyecto `jenny-rojas`, PostgreSQL 16, región **AWS us-east-2 (Ohio)**, la misma de las funciones y las fotos.
2. En **SQL Editor**: `alter role neondb_owner set statement_timeout = '15s';` (el nombre del rol figura en la conexión).
3. En **Connect**, copiá las dos direcciones: con **Connection pooling** activado y sin activar.
4. En Netlify, **Environment variables**, cargá las de la tabla **solo en el contexto Production**. Ninguna va en `netlify.toml`: no llegaría a las funciones.

| Variable | Valor |
|---|---|
| `CONTENIDO` | `base` |
| `DATABASE_URL` | La dirección agrupada (tiene `-pooler`), marcada como secreta |
| `DATABASE_URL_DIRECTA` | La otra, para las migraciones. Secreta |
| `APP_SECRET` | Lo que imprima `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Secreta. Si se pierde, hay que volver a activar el segundo factor |
| `SITE_URL` | La dirección definitiva, sin barra final |

5. Publicá, y desde tu PC, con esas variables en `.env.local`: `npm run admin:invitar -- --email=… --nombre="Jenny"`. El enlace se usa una sola vez.
6. **Se da por bueno si,** en el sitio publicado: una foto de 4 MB sube desde un iPhone; un cambio se ve en la segunda visita; una foto retirada da 404; y una consulta de prueba llega.

## 8. Riesgos

| Riesgo | Probable | Qué hacer |
|---|---|---|
| **Se acaban los créditos y se apaga el sitio** | Media | Plan Personal con recarga antes del primer anuncio; juntar publicaciones; mirar el consumo cada mes |
| **Nadie aplica los parches.** En diciembre hubo [diez fallas en Next, ocho altas](https://nextjs.org/blog/december-2026-security-release), y una [se corrige solo en el adaptador](https://www.netlify.com/changelog/2026-12-15-nextjs-security-vulnerabilities/) | Media | Next 16.5.2 y adaptador 5.16.12 o posteriores. Una persona con nombre. Si no la hay, opción (a) |
| **Se pierden las fotos.** Blobs no tiene copias y la foto base no es el original | Media | Copia semanal a otro lugar, con un script desde la PC. Originales en una carpeta de Jenny |
| Netlify le pone precio a Blobs | Media | El segundo controlador: carpeta en un servidor, o Cloudflare R2, [gratis hasta 10 GB](https://developers.cloudflare.com/r2/pricing/) |
| Datos personales en una vista previa | Baja | Las previas no tienen base |

## 9. Volver atrás

| Cuándo | Cómo | Cuesta |
|---|---|---|
| Hasta 30 días después | **Deploys** → el anterior → **Publish deploy**. Vuelve en el momento. El sitio viejo no usa base ni variables | 0 créditos |
| Más adelante | Subir el ZIP, o revertir a `v1.0.0-pre-rediseno` y publicar | 15 créditos |
| Una migración salió mal | Las migraciones no vuelven. Instantánea en Neon antes de cada una; las que borran, en dos publicaciones | — |
| Irse de Netlify | `SALIDA=standalone`, `pg_dump` y copiar las fotos a `UPLOADS_DIR`. Hay que ensayarlo una vez antes de cargar cien fotos | Un servidor |

En **Deploys**, el candado deja fija la versión publicada aunque entren cambios a `main`. Conviene ponerlo mientras dura el rediseño.

## Sin verificar

El plan de la cuenta de Tomás. Qué variables existen dentro de una función. El precio de Blobs. La región y las condiciones comerciales de Neon gratis. Si el dominio está libre. Y todo lo que solo se ve en Netlify: purga real, arranque en frío, IP de la visita y una foto desde un iPhone.

## Lo que discuto

1. **A la coordinación: publicar sin panel.** Con nueve trabajos y una sola persona que edita, el contenido en el repositorio alcanza para lanzar. El panel suma acceso, base, fotos y copias: que llegue probado, dos semanas después si hace falta, y no el mismo día.
2. **Al pedido, y a mí mismo: el panel propio es lo más caro de esta arquitectura.** No en dólares, en mantenimiento. Pongo una prueba: si subir una foto y publicar un trabajo no anda en un iPhone real con las pantallas de la etapa 1, se cambia a Payload antes de seguir sumando pantallas.
3. **A Panel, que prefiere el servidor de Tomás.** Es cierto que ya tiene disco y copias. Pero corre con un solo procesador, comparte máquina con otros dos negocios, no tiene vistas previas y necesita un dominio que no existe. Lo dejo como salida, no como punto de partida.
4. **A SEO, que pide contraseña en la vista previa.** Netlify no la da en los planes gratis ni Personal. O el proyecto pasa a privado y solo lo ve Tomás, o se acepta que la vea quien tenga el enlace. Con fotos sin permiso firmado, eso lo decide Tomás.
5. **A «la calidad de las fotos es prioritaria».** Hoy la foto se achica a 2.560 píxeles antes de subir y el original no se guarda. Para mostrarla entera alcanza; para recortar unos ojos, no: en una foto vertical, un tercio del ancho son 640 píxeles. Mandarla en partes de 4 MB conserva los 12 MP y suma poco código. Lo haría en la etapa 1.
6. **A «que sirva en Netlify y en un servidor propio».** Se conserva la puerta de salida, no la promesa. Dos alojamientos vivos son el doble de pruebas para un sitio que usa uno.
