# Publicar, y volver atrás

El sitio nuevo sale en dos pasos: primero el sitio público, sin base ni claves; después, el panel. Cada paso se puede deshacer en minutos.

> **Cada cambio en `main` intenta publicar.** Hay una traba a propósito: si faltan permisos de fotos o una forma de contacto, la compilación de producción se corta con un mensaje claro y **sigue en línea la versión anterior**.

## Cómo quedó `main`

El 28 de diciembre de 2026 se integraron a `main` el [arreglo del sitio anterior](https://github.com/tnistal97/Jenny/pull/2) y el [sitio nuevo](https://github.com/tnistal97/Jenny/pull/1). **Ninguno de los dos está en línea todavía:** Netlify no llegó a compilar ([por qué](#si-netlify-o-github-aparecen-en-rojo)).

- **El sitio nuevo** se publica solo cuando estén cargados los datos de Jenny (paso 1) y Netlify vuelva a compilar.
- **El arreglo** no hace falta esperarlo: se puede publicar a mano. En Netlify → «Deploys», arrastrar la carpeta compilada al recuadro del final. Tomás la recibió en un ZIP; para volver a armarla:

  ```bash
  git worktree add --detach ../jenny-arreglo 5380bac && cd ../jenny-arreglo && npm ci && npm run build
  ```

  La carpeta es `out`.

## Antes de tocar nada

Todo esto lo hace Tomás, una sola vez.

1. **Plan de Netlify.** En «Usage & billing», anotar el plan y los créditos. Si es un plan anterior a septiembre de 2025, no cambiarlo: el cambio no tiene vuelta.
2. **Copia del sitio actual.** En el sitio → «Deploys» → el publicado → «Download». Guardar el ZIP fuera de Netlify.
3. **Contenido del panel viejo.** Lo que alguien haya editado en `/admin/` quedó guardado **solo en ese navegador**. En cada equipo donde se haya usado: `/admin/` → «Exportar», y guardar el archivo.
4. **Fijar la versión.** En «Deploys», «Lock to stop auto publishing» en la versión publicada. Así nada se publica solo mientras se revisa.
5. **La contraseña vieja del panel** está a la vista en el sitio público. Si se usa en otra cuenta, cambiarla ahí hoy. En Netlify, «Environment variables», borrar `NEXT_PUBLIC_JENNIFER_ADMIN_PASS`: el sitio nuevo no la usa y no tiene por qué seguir ahí.
6. **Marcar la versión anterior.** El sitio de hoy es el commit `177a4a7` de `main`. Desde la sesión donde se hizo el rediseño, GitHub no permite crear etiquetas. En una copia del repositorio:

   ```bash
   git fetch origin && git tag v1.0.0-pre-rediseno 177a4a7 && git push origin v1.0.0-pre-rediseno
   ```

## Paso 1 · El sitio público

1. Subir los datos del punto 2 en un pull request y mirar su vista previa. No aparece en Google, pero cualquiera con el enlace la puede abrir: no difundirlo. Muestra, marcadas, las fotos que ya se veían en el sitio anterior aunque les falte el permiso; **las que nunca se publicaron no salen ahí**, así que en la portada va otra foto. Para ver todo, hay que correrlo en una computadora.
2. Los datos que van en el repositorio:
   - `contenido/textos.json` → «ajustes»: WhatsApp, mail, zona, y `"indexable": true` cuando esté todo listo.
   - `contenido/fotos/catalogo.json` → «permiso» de cada foto autorizada: `"persona": "autorizada"`, `"autor": "autorizada"` y la constancia (quién, por dónde, cuándo). Si alguien dice que no, `"rechazada"`: esa foto no sale en ningún lado, tampoco en una vista previa ni al pasar al panel.
   - `contenido/proyectos.json` → `"notasAprobadas": true` en cada trabajo cuyas notas haya leído Jenny. Sin eso, la ficha sale sin lo que se hizo en ojos, piel y labios ni los colores: en la vista previa se ven, en el sitio publicado no.
3. Controlar qué falta:

   ```bash
   npm install
   ```

   ```bash
   CONTEXT=production npm run listo
   ```

   Cuando diga «Se puede publicar», está.
4. Si se quiere recibir los pedidos por mail sin base de datos: en Netlify, «Forms» → activar la detección, volver a publicar la vista previa, configurar el aviso por mail, mandar un pedido de prueba y, **solo si llegó**, cargar la variable `FORMULARIOS` con el valor `netlify`.
5. Integrar el pull request, destrabar la publicación y publicar.
6. Revisar en un iPhone y en una computadora: Inicio, un trabajo, el botón de WhatsApp (que abra el chat correcto con el mensaje escrito), el pedido de Producciones, y `/admin/`, que tiene que dar 404.

## Paso 2 · El panel

Hace falta una persona con nombre que aplique las actualizaciones de seguridad. Si no la hay, conviene quedarse en el paso 1.

1. En [neon.com](https://neon.com), con un mail de Jenny: proyecto `jenny-rojas`, PostgreSQL 16, región AWS us-east-2 (Ohio).
2. En «SQL Editor», con el nombre de rol que figure en la conexión:

   ```sql
   alter role neondb_owner set statement_timeout = '15s';
   ```

3. En Netlify, «Environment variables», **solo para el contexto Production**, marcadas como secretas y disponibles tanto al compilar como en las funciones. Si faltan al compilar, el panel no se prende: las páginas ya quedaron fijas y «Retirar ya» no podría sacar una foto. La lista, con qué va en cada una, está en `.env.example`: `DATABASE_URL`, `DATABASE_URL_DIRECTA`, `APP_SECRET`, `SITE_URL`. Todavía no cargar `CONTENIDO`.
4. Aplicar las migraciones desde una computadora, con esas variables en `.env.local`:

   ```bash
   npm run db:migrate
   ```

5. Publicar. El sitio se ve igual que antes: sigue leyendo el repositorio hasta que haya contenido en la base.
6. Crear el acceso. El enlace se usa una sola vez y vence a las 72 horas:

   ```bash
   npm run admin:invitar -- --email=EL_MAIL --nombre="Jenny"
   ```

   Que `EL_MAIL` no sea el que está publicado en el sitio: quien lo conozca puede trabar por un rato el ingreso desde un equipo nuevo. Para quien mantiene el sitio, sumar `--rol=soporte`: no ve consultas ni agenda, ni puede cambiar a dónde escriben las clientas.

7. Entrar, activar el código del celular y hacer la **carga inicial**. A partir de ahí manda la base.
8. **El mismo día:** cargar `CONTENIDO` con el valor `base` y volver a publicar. Desde ese momento el sitio nunca vuelve al contenido del repositorio. Hasta hacerlo, las fotos de la carga inicial siguen también en su dirección vieja (`/fotos/…`) y «Retirar ya» no las cierra: el panel lo recuerda en Inicio.
9. **Se da por bueno si,** en el sitio publicado: una foto de 4 MB sube desde un iPhone; un cambio se ve en la segunda visita; una foto retirada da 404, y un pedido de prueba llega al panel.

## Si Netlify o GitHub aparecen en rojo

El 27 y el 28 de diciembre de 2026 los controles fallaron **sin llegar a arrancar**. No es el código: las mismas pruebas pasan desde un clon limpio, y la compilación con las herramientas de Netlify termina bien.

| Qué se ve | Qué es | Qué hacer |
|---|---|---|
| En «sitio» y «navegador»: *The job was not started because recent account payments have failed or your spending limit needs to be increased* | La cuenta de GitHub tiene un pago rechazado o llegó a su límite | GitHub → «Settings» → «Billing & plans». Después, en «Actions», «Re-run all jobs» |
| En Netlify, el despliegue de `main` termina con «No se publica. Sigue en línea la versión anterior» | Es la traba: faltan los permisos de las fotos o el WhatsApp. La lista de lo que falta sale justo arriba | Cargar los datos del paso 1 |
| «Deploy Preview failed», o un despliegue que falla a los pocos segundos | Netlify no llegó a compilar. No es el código: pasa igual con el arreglo urgente, que es el sitio de siempre con un cambio chico. Lo más probable, sin confirmar: en un repositorio privado [solo compila lo que suben autores que reconoce](https://docs.netlify.com/deploy/deploy-overview/), y estos commits los firmó el agente. También puede ser un límite del plan | Abrir el registro en «Deploys»: dice el motivo. Si es el autor, quien es dueño del equipo aprueba el pedido en «Deploys». En el plan gratis puede que no lo permita |

## Volver atrás

| Situación | Qué hacer | Tarda |
|---|---|---|
| Algo se ve mal después de publicar | Netlify → «Deploys» → la versión anterior → «Publish deploy» | Un minuto |
| Pasaron más de 30 días y Netlify ya borró esa versión | Subir el ZIP que se descargó, o volver a publicar el commit `177a4a7`, que es el sitio anterior completo | Cinco minutos |
| El panel falla | El sitio público sigue en línea. Si no se arregla: anotar primero en `contenido/fotos/catalogo.json`, como `"rechazada"`, cada foto que se haya retirado desde el panel; después sacar `CONTENIDO` y `DATABASE_URL` y volver a publicar. Sin el primer paso, esas fotos reaparecen | Quince minutos |
| Se publicó algo por error desde el panel | En el trabajo, abajo: «Versiones anteriores» → la de antes → «Publicar», u «Ocultar del sitio» | Segundos |
| Hay que bajar una foto ya | Panel → «Fotos» → «Retirar ya». Sin panel: poner `"rechazada"` en el catálogo y publicar. Si la compilación se corta porque quedan pocos trabajos, cargar `PUBLICAR_IGUAL=si` y repetir. Después, en Netlify, borrar las versiones anteriores: cada una conserva su propia copia | Segundos, o cinco minutos |
| Una migración salió mal | Restaurar la copia de Neon anterior a la migración. Hacer una copia antes de cada una | Diez minutos |

Las migraciones no se deshacen solas. Una que borre datos va siempre en dos publicaciones: primero se deja de usar la columna y recién en la siguiente se borra.

## Todos los días, solo

A las 00:10 de Buenos Aires, `netlify/functions/tarea-diaria.mts` llama a `/api/tareas/diaria/`: saca las fotos cuyo plazo venció, borra las consultas que cumplieron doce meses y las subidas que nunca terminaron, y renueva las páginas. Se ve en Netlify, en «Functions». En un servidor propio hace falta un cron que mande el mismo pedido.

## Datos personales

No es asesoramiento legal: hay que confirmarlo con quien asesore a Jenny. Antes de prender el panel o los formularios de Netlify:

- **La página de Privacidad** se arma sola según lo que esté prendido. Falta sumar un domicilio y un mail para ejercer los derechos, y copiar tal cual los textos que ordena la Resolución 14/2018 de la Agencia de Acceso a la Información Pública. No los pudimos comprobar desde acá, así que la página los dice en palabras simples.
- **Inscribir la base** en el registro de esa Agencia (artículo 21 de la Ley 25.326).
- **Guardar los contratos de tratamiento de datos** de Netlify y de Neon: los datos van a Estados Unidos.
- **Si alguien pide que se borren sus datos:** la consulta → «Borrar los datos de esta persona». Encuentra todas las suyas por teléfono, mail o Instagram. Revisar a mano la agenda cargada sin consulta y las constancias de las fotos.

## Copias de seguridad

- **Contenido**, desde el panel: «Copias» → «Bajar el contenido». Una vez por mes y antes de cada cambio grande. No lleva consultas, pero sí dice quién dio permiso por cada foto.
- **Todo** (base y fotos), desde una computadora:

  ```bash
  npm run respaldo
  ```

  Guarda una carpeta con fecha. Tiene datos de clientas: va a un disco cifrado y se borra a los 30 días. Si alguna vez se restaura, hay que rehacer lo que pasó después de esa fecha: fotos retiradas y personas que pidieron que se borraran sus datos.
- **Los originales** de las fotos del sitio anterior están en `contenido/fotos/originales/`, con su huella en `respaldo.json`.

## Dominio propio

1. Lo registra Jenny a su nombre en nic.ar. Recomendado: `jennyrojas.com.ar`. El mismo día, `jennyrojas.makeup`, que redirige.
2. En Netlify, «Domain management» → agregar el dominio y seguir los pasos. El certificado se genera solo.
3. Cargar `SITE_URL` con la dirección definitiva y volver a publicar.
4. Sumar esta regla a `netlify.toml`, para que la dirección vieja lleve a la nueva y Google pase lo que ya sabía. Recién ese día: antes, dejaría el sitio dando vueltas.

   ```toml
   [[redirects]]
     from = "https://portafoliojenny.netlify.app/*"
     to = "https://jennyrojas.com.ar/:splat"
     status = 301
     force = true
   ```

5. No borrar ni renombrar el sitio de Netlify: la dirección vieja tiene que seguir redirigiendo, al menos un año.
6. En Search Console, sumar la propiedad nueva y mandarle `https://jennyrojas.com.ar/sitemap.xml`.

## Mantenimiento

Una vez por mes: mirar el consumo en Netlify, bajar una copia y aplicar las actualizaciones. Si Next.js o Netlify avisan de una falla grave, dentro de las 48 horas:

```bash
npm outdated
```
