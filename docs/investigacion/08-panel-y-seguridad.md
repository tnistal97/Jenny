# 08 · Panel administrativo y seguridad

> **Informe de la primera ronda.** Se conserva como lo entregó cada especialista. Lo que cambió después está en [`docs/debate/02-decisiones.md`](../debate/02-decisiones.md).

Especialista en panel y seguridad · 27/12/2026 · Para que decida la coordinación.

**Cómo leerlo.** *[Medido]*: lo corrí en esta sesión con Next 16.5.3, PostgreSQL 16.16, Chrome 159 y las fotos del repositorio. *[Código]*: leído en el repositorio o en el paquete publicado. *[Doc]*: fuente enlazada, leída por el buscador. *[Estimado]*: cuenta mía. **Sin comprobar:** nada corrió en Netlify ni en un iPhone de verdad.

## En diez líneas

1. **La hipótesis se sostiene, con correcciones.** Documentos para el contenido; tablas para lo que tiene reglas, personas o fechas.
2. **Le falta una pieza:** dónde viven los archivos de las fotos. Netlify no tiene disco; van a Netlify Blobs, o a una carpeta en un servidor propio.
3. **Una foto necesita dos permisos:** el de quien aparece y el de quien la sacó. Hoy no hay constancia de ninguno, y con la regla estricta el portfolio arranca vacío. Propongo una vía provisoria con fecha de vencimiento.
4. **Publicar y retirar no son lo mismo.** Publicar puede mostrar un instante la versión anterior; retirar un permiso, no.
5. **Política de contenido:** estricta en el panel; en el sitio estático, sin `nonce`. La alternativa que documenta Next rompe la página.
6. **De Makeup by Ana** se copian tal cual unas 2.000 líneas probadas, se adaptan 2.600 y no se traen otras 2.600.
7. **Dos fallas que no hay que heredar:** el registro de errores guarda nombre, teléfono y mensaje de la clienta; y en Netlify el límite por conexión contaría a todas las visitas como una sola.
8. **Agenda y calendario:** versión mínima y apagada. No haría calendario público con horarios, señas ni ficha de clientas.
9. **La contraseña expuesta no abre datos de nadie.** El riesgo es que se use en otra cuenta. Propongo sacar ese panel de producción ya, con autorización.
10. **Sin una persona con nombre que aplique las actualizaciones de seguridad, no lo publicaría.**

## 1. Veredicto sobre la hipótesis

| Punto | Veredicto | Qué falla o falta | Qué haría |
|---|---|---|---|
| Un solo Next.js 16 en la raíz | ✅ | Se pasa de archivos sueltos a un servidor que hay que parchar. `next@14.2.5` tiene 38 avisos en `npm audit`; 16.5.3, ninguno hoy *[Medido]* | Páginas públicas estáticas y panel dinámico, con dos *layouts* raíz separados |
| Netlify **y** servidor propio | 🟡 | Cambian cuatro cosas: archivos, dirección IP, tareas programadas y purga de caché. Mantener las dos vivas duplica las pruebas | Esas cuatro funciones en `src/server/plataforma/` y **una** plataforma en uso |
| Contenido como documentos | ✅ | Pierde claves foráneas, dos pestañas se pisan, no hay papelera ni dirección única | Modelo de la sección 3 |
| Borrador, «Publicar» y versiones | ✅ | Un WhatsApp guardado y sin publicar manda consultas al número viejo. Las versiones conservan lo que alguien pidió borrar | Ajustes y orden se aplican al guardar, con «Deshacer»; el resto, borrador automático y un botón «Publicar 3 cambios». Veinte versiones; retirar un testimonio borra las suyas |
| Vista previa con borradores | ✅ | La cookie de Next vale hasta la próxima compilación, aunque se cierre la sesión | Exigir además la sesión. Así probado, la página sigue siendo estática *[Medido]* |
| Fotos en su tabla | ✅ | Un permiso no alcanza y falta el almacén | Dos permisos, constancia y vencimiento; la base anota qué documento usa cada foto |
| Sin base, contenido semilla | 🟡 | Si la semilla cubre también una base **caída o vacía**, un despliegue revive una foto retirada. Y una foto semilla queda en los despliegues viejos | Tres estados que no se mezclan: sin `DATABASE_URL`, semilla; con base, solo la base; si no responde, la compilación falla *[Medido]* y queda la versión anterior |
| Achicar en el celular | ✅ | El original de cámara no llega al servidor: queda en el celular, y alcanza para 1920 px de ancho | 48 MP con ubicación → 1920 × 2560, 0,64 MB, sin metadatos *[Medido]*. Límite real por pedido: [4,5 MB](https://docs.netlify.com/build/functions/configuration/) *[Doc]* |
| Cuatro módulos apagables | 🟡 | Cada interruptor suma tablas, pantallas y datos personales | Dos: agenda y fechas tomadas. Presupuesto e historial salen de la consulta |

**Documentos o una tabla por entidad.** Elijo documentos, pero solo para el contenido.

| | Documentos | Una tabla por entidad |
|---|---|---|
| Código | Un servicio para los ocho tipos | En Ana, tres listas simples llevan 249 líneas, sin borrador, versiones ni vista previa *[Código]* |
| Sumar o cambiar un campo | Esquema zod | Migración y despliegue |
| Referencias | **Las pierde.** Se reponen para las fotos con una tabla que completa la base | Gratis |
| Reglas duras | `check` sobre el JSON: funciona, pero un campo mal escrito no lo frena la base | Naturales |
| Tamaño | Entra todo en una lectura: 559 documentos en unos 10 ms *[Medido]*. Cachear por tipo: la caché de Next no acepta más de 2 MB por entrada *[Código]* | Mejor con miles de filas, que no va a haber |

**Publicar, retirar y base caída** *[Medido]*:

| Aviso a la caché | Primera visita | Si la base no responde |
|---|---|---|
| `revalidateTag('sitio', 'max')` | Versión anterior; la segunda ya ve la nueva | Sigue la anterior (200) |
| `{ expire: 0 }` o `revalidatePath` | Versión nueva | **Error 500** |

Publicar usa `max` y el servidor visita la página antes de decir «Publicado». Retirar usa `expire: 0`, purga la foto en la red de Netlify y comprueba que ya no esté. En un servidor propio hay que borrar `.next/cache/fetch-cache` antes de compilar: si no, revive contenido viejo *[Medido]*. El adaptador de Netlify (5.16.13) ya lo hace, y contempla `proxy.ts`, `after()` y la purga por etiqueta *[Código]*.

**Fotos: almacén y proceso.** Maestras privadas y variantes públicas con nombre al azar. En Netlify, Blobs con lectura consistente: por defecto un borrado [tarda hasta 60 s](https://docs.netlify.com/build/data-and-storage/netlify-blobs/) *[Doc]*. Generar AVIF y WebP lleva de 1,5 a 7,3 s por foto en un núcleo de 2,1 GHz *[Medido]*; en una función de 1 GB, calculo el doble *[Estimado]*, con tope de 60 s *[Doc]*. Subir y procesar van en pedidos separados, de a una: si procesar falla, la foto no se pierde.

## 2. Qué se reutiliza de Makeup by Ana

Líneas en `/home/user/anamakeup-def/web/`. Los textos, colores, fotos, datos iniciales (`drizzle/0002`, `0004`), `src/content` y `src/components` no se traen nunca.

| Módulo (líneas) | Destino | Qué cambia, o por qué no |
|---|---|---|
| Acceso: `auth` 320, `usuarios` 417, `limites` 21, `auditoria` 19, `resultado` 22 | **Igual**, con agregados | Cambian tres textos de marca. Se suma: segundo factor obligatorio, rol, clave de la invitación después de `#`, y pedir contraseña y código antes de exportar |
| `fechas` 69, `contacto` 25, `fotos/procesar` 145, `consultas-estado` 31 | **Igual** | Sumar el ancho de 1920 |
| Migrar, invitar, base local y base de pruebas 238; pruebas de acceso 699 | **Igual** | Migrar usa un candado de sesión: necesita la conexión directa, no la agrupada |
| Plataforma: `peticion` 22, `env` 24, `client` 33, `proxy` 54, `instrumentation` 42 | Adaptar | IP según plataforma. `nonce` solo en `/panel`. Las tareas pasan a una ruta con secreto: en funciones no hay temporizadores |
| Consultas: servicio, contrato, mensaje, atribución y ruta 798 | Adaptar | Sin zonas ni clave a servicios. Suma perfil (particular o profesional) y detalle. **No registrar el error de la base entero** |
| Fotos: `gestion` 678, `archivos` 92, rutas y dominio 141 | Adaptar a la mitad | Dos permisos. Categoría, orden y portada pasan al trabajo. Almacén en lugar de disco |
| `avisos` 119, `mantenimiento` 59, `clientas` 214 | Adaptar | De `clientas` queda el derecho de acceso y supresión, por teléfono o email |
| Ajustes y lectura pública 345 | Rehacer | `sitio.ts` recuerda en la memoria de un proceso; en funciones hay muchos |
| Reservas, motor de disponibilidad, horarios, bloqueos, zonas, señas, Google Calendar 1.785 | **No** | Suponen turnos por hora, traslado entre zonas, seña y una duración por servicio. De Jenny no sabemos nada de eso |
| Servicios, preguntas, opiniones 249; cola, catálogo, planilla y lote 231 | **No** | Los reemplaza el servicio de documentos. La cola vive en memoria y el catálogo es contenido de Ana |
| Estadísticas y eventos 375 | **No** | El embudo depende de reservas y señas. Cada evento aislado despierta la base cinco minutos: unos 160 por día agotan [el plan gratis de Neon](https://neon.com/docs/introduction/plans) *[Estimado]* |

**Total:** 2.006 líneas iguales, 2.621 para adaptar (quedarían unas 1.700) y 2.640 que no vienen. Lo nuevo, *[Estimado]*: documentos y publicación 700, plataforma 200, pantallas 3.000 (Ana todavía no las tiene) y pruebas 1.200. Redactarlo le lleva a un agente alrededor de un cuarto de hora; lo que manda es probarlo en Netlify y en un iPhone, y los datos que faltan de Jenny.

**La falla del registro** *[Medido con el mismo patrón]*. Si la base rechaza una consulta, Drizzle arma el mensaje con todos los valores y `api/consultas/route.ts:57` lo escribe: quedan nombre, teléfono y texto. Se registra solo el código de error. **También hay que corregirlo en Makeup by Ana.**

## 3. Modelo de datos

Este SQL es el que probé, extraído de este documento y montado sobre las migraciones de Ana: 38 casos contra PostgreSQL 16 (33 de este SQL y 5 de la regla de agenda), sin fallas *[Medido]*.

```sql
create type permiso_persona as enum ('pendiente','autorizada','no_aparece','rechazada');
create type permiso_autor   as enum ('pendiente','autorizada','propia','rechazada');

create table fotos (
  id uuid primary key default gen_random_uuid(), creada_en timestamptz not null default now(),
  alt text, creditos jsonb not null default '[]', origen_url text,   -- cada crédito dice si puede mostrarse
  persona permiso_persona not null default 'pendiente', autor permiso_autor not null default 'pendiente',
  constancia text,                 -- privado: quién dijo que sí, por dónde y cuándo
  provisoria_hasta date,           -- ya estaba publicada: plazo para conseguir la constancia
  aparece_menor boolean not null default false, retirada_en timestamptz,
  maestra text, ancho integer, alto integer, variantes jsonb not null default '[]', foco_x smallint default 50, foco_y smallint default 35,
  constraint fotos_constancia check (constancia is not null
    or (persona <> 'autorizada' and autor <> 'autorizada' and provisoria_hasta is null)),
  constraint fotos_menor check (not aparece_menor or (provisoria_hasta is null and persona <> 'no_aparece')),
  constraint fotos_plazo check (provisoria_hasta <= date '2027-03-31'));  -- a definir; estirarlo exige migrar
create view fotos_publicables as select * from fotos
  where maestra is not null and alt is not null and retirada_en is null
    and persona <> 'rechazada' and autor <> 'rechazada'
    and ((persona in ('autorizada','no_aparece') and autor in ('autorizada','propia'))
      or provisoria_hasta >= (now() at time zone 'America/Argentina/Buenos_Aires')::date);

create table documentos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('texto','servicio','categoria','proyecto','pregunta','testimonio','publicacion','ajuste')),
  clave text, orden integer not null default 0,       -- clave: solo los únicos, como 'inicio' o 'contacto'
  borrador jsonb not null, publicado jsonb,
  publicado_en timestamptz, publicado_por uuid references admin_users on delete set null,
  revision integer not null default 1, archivado_en timestamptz,
  constraint documentos_papelera check (archivado_en is null or publicado is null), check ((publicado is null) = (publicado_en is null)),
  constraint testimonios_permiso check (tipo <> 'testimonio' or publicado is null
    or (coalesce(publicado->>'autorizado','') = 'true' and coalesce(publicado->>'constancia','') <> '')));
create unique index documentos_clave on documentos (tipo, clave) where clave is not null;
create unique index documentos_slug on documentos (tipo, (publicado->>'slug')) where publicado ? 'slug';
create table versiones (id bigserial primary key, documento_id uuid not null references documentos on delete cascade,
  contenido jsonb not null, por uuid references admin_users on delete set null, en timestamptz not null default now());
create table documento_fotos (documento_id uuid not null references documentos on delete cascade,
  foto_id uuid not null references fotos on delete restrict, lado text not null check (lado in ('borrador','publicado')),
  primary key (documento_id, foto_id, lado));         -- la completa la base; nadie la escribe a mano

create function documentos_al_guardar() returns trigger language plpgsql as $$ begin
  delete from documento_fotos where documento_id = new.id;
  insert into documento_fotos select distinct new.id, (r.v #>> '{}')::uuid, r.lado from (
      select jsonb_path_query(new.borrador, 'strict $.**.fotoId') v, 'borrador' lado
      union all select jsonb_path_query(new.publicado, 'strict $.**.fotoId'), 'publicado') r where jsonb_typeof(r.v) = 'string';
  if new.publicado is not null and (tg_op = 'INSERT' or new.publicado is distinct from old.publicado) then
    if exists (select 1 from documento_fotos d where d.documento_id = new.id and d.lado = 'publicado'
               and not exists (select 1 from fotos_publicables f where f.id = d.foto_id)) then
      raise exception 'Hay una foto que no se puede publicar' using errcode = '23514', constraint = 'documentos_fotos_publicables';
    end if;
    insert into versiones (documento_id, contenido, por) values (new.id, new.publicado, new.publicado_por);
  end if;
  return null; end $$;
create trigger documentos_al_guardar after insert or update of borrador, publicado on documentos
  for each row execute function documentos_al_guardar();

-- Lo que cambia en las tablas que vienen de Ana
alter table inquiries drop column client_id, drop column zone_id, drop constraint inquiries_service_id_services_id_fk,
  add column perfil text not null default 'particular' check (perfil in ('particular','profesional')),
  add column detalle jsonb not null default '{}', add column presupuesto_vence date,
  add constraint inquiries_conformidad check (kind not in ('presupuesto','lista_espera') or privacy_accepted_at is not null);
alter table admin_users add column rol text not null default 'duena' check (rol in ('duena','soporte'));
```

- **Lo que garantiza la base:** nada se publica con una foto sin los dos permisos; retirar un permiso siempre se puede y la foto deja de leerse en ese instante; un plazo vencido la baja sola; una menor nunca entra por la vía provisoria; no se borra una foto en uso; un testimonio sin constancia no sale; no hay dos trabajos con la misma dirección; no se guarda un formulario sin la conformidad de privacidad.
- **Lo que cuida el código:** el sitio lee **solo** de `fotos_publicables`; un trabajo sin fotos publicables no se muestra; guardar compara `revision` y avisa si otra pestaña cambió lo mismo; cambiar una dirección deja la vieja redirigiendo.
- **Tablas que vienen de Ana:** personas, sesiones, invitaciones, límites, registro, avisos y consultas. El rol **soporte** (Tomás) no ve consultas desde el panel.
- **Agenda (etapa 2):** la regla de superposición de Ana, pero solo entre trabajos **confirmados**. En producciones es común reservar una fecha «en primera opción» y aceptar una segunda ([ejemplo](https://www.screenguild.co.nz/news/articles/booking-system-how-pencil-bookings-work)). La regla de Ana lo prohíbe. *[A confirmar con Jenny]*

## 4. Amenazas

| Qué puede pasar | Probable | Daño | Qué lo evita |
|---|---|---|---|
| Una foto publicada sin permiso, o que hay que bajar ya | **Alta** | Alto | Regla en la base, «Retirar ya» en dos toques, purga y comprobación |
| Jenny borra o pisa algo sin querer | **Alta** | Medio | Papelera de 30 días, versiones, deshacer, copias |
| Robo del iPhone con el panel abierto | Media | Alto | Ver y cerrar sesiones; contraseña y código otra vez para exportar, sumar personas o cambiar el acceso |
| Contraseña repetida o engaño por mensaje | Media | Alto | Segundo factor obligatorio, mínimo de 12 caracteres, invitación de un solo uso |
| Alguien entra a Netlify, GitHub, Neon o el dominio | Media | **Total** | Cuentas a nombre de Jenny, segundo factor en todas, códigos de recuperación guardados |
| Falla de Next o React sin parchar | Media | Alto | Avisos automáticos y una persona responsable. En 2026 hubo tandas en [mayo](https://www.netlify.com/changelog/2026-05-08-react-nextjs-security-vulnerabilities/) y [julio](https://nextjs.org/blog/july-2026-security-release) *[Doc]* |
| Se agota el cupo gratis y Netlify [pausa el sitio](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/billing-faq-for-credit-based-plans/) *[Doc]* | Media | Medio | Páginas estáticas, imágenes livianas, revisar el consumo cada mes |
| Robots que prueban claves o llenan el formulario | Alta | Bajo | Límites en la base, campo trampa, tiempo mínimo, marca de sospechosa |
| Filtración de consultas | Baja | Alto | Pocos datos, plazo de borrado, registros y avisos sin datos personales, copias cifradas. La base real solo en producción: las vistas previas usan datos ficticios |
| Un texto o un archivo que ejecuta código | Baja | Alto | Texto plano, enlaces validados, política de contenido. Fotos: tipo por contenido y vuelta a codificar, sin SVG. Los formularios públicos no reciben archivos |

**Ingreso.** Se copia el de Ana: scrypt (0,22 s por intento *[Medido]*), sesión de 30 días sin uso y 90 como máximo, cookie `__Host-`, código del iPhone con ocho de recuperación. Cambian dos cosas: el segundo factor se activa en el primer ingreso, y la invitación lleva la clave después de `#`, para que no quede en los registros de Netlify. El acceso se recupera desde la computadora de Tomás, que confirma por llamada, no por mensaje. Face ID como llave de acceso: después, porque queda atado al dominio definitivo. Cada escritura controla el origen, además de `SameSite=Lax`; y el guardado va por rutas fijas, no por acciones de servidor, porque el celular queda abierto días y esas direcciones cambian con cada despliegue.

**Límites sin memoria compartida.** El contador de Ana ya vive en la base: con seis procesos y 600 pedidos a la vez dejó pasar exactamente 20 *[Medido]*. Lo que falla es la conexión: usa `x-real-ip`, que escribe nginx y Netlify no. Todas las visitas serían la misma, y **la consulta 31 del día se rechazaría para cualquiera**. Va [`x-nf-client-connection-ip`](https://answers.netlify.com/t/get-users-ip-address/97193). Un límite nunca deja a nadie sin salida: el enlace de WhatsApp se arma en el navegador y funciona igual.

**Política de contenido con páginas estáticas** *[Medido en una aplicación de prueba]*:

| Opción | ¿Estática? | Resultado |
|---|---|---|
| `nonce` por pedido, como Ana | [No](https://nextjs.org/docs/app/guides/content-security-policy) | **Elegida para el panel:** todos los scripts con `nonce`, 0 violaciones. En el sitio obligaría a armar cada visita |
| Huellas de Next (SRI, experimental) | Sí | 8 violaciones y la página no responde a los toques |
| Complemento de Netlify | Sí | Le pone `nonce` a todo `<script>` del HTML, también a uno inyectado *[Código]*. No existe en un servidor propio |
| **`'unsafe-inline'` solo en scripts y estilos, el resto cerrado** | Sí | 0 violaciones. **Elegida para el sitio** |

Lo que se resigna es frenar un script inyectado en el sitio público. Lo compensan: nada de HTML ni Markdown en los campos, datos estructurados con `<` escapado (probé inyectar uno y no corrió), enlaces solo `https`, y `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`. Con dominio propio, el panel se muda a `panel.` para que una falla del sitio no alcance la sesión. Además: HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy` y `no-store` en todo el panel.

**Consultas (Ley 25.326).** Se guarda nombre, un contacto, fecha, localidad y mensaje; nada de salud ni domicilio. Sin avance, se anonimiza a los 12 meses *[A definir con asesoría legal]*. Pedido de acceso: [10 días corridos; supresión, 5 hábiles](https://www.argentina.gob.ar/aaip/datospersonales/derechos) *[Doc]*. Pendientes legales: inscribir la base, y el artículo 12, porque Netlify y Neon guardan fuera del país (hay [cláusulas modelo nuevas desde el 25/11/2026](https://www.argentina.gob.ar/normativa/nacional/norma-432523/texto)).

## 5. Pantallas, pensadas para el iPhone

Barra de abajo: **Inicio · Consultas · ＋ · Trabajos · Más**. El ＋ es la tarea reina.

**Publicar un trabajo.** Objetivo a probar con Jenny: seis fotos en menos de tres minutos, con una mano.

1. **＋** abre la Fototeca. Las fotos se achican y suben de a una mientras ella sigue. Si se corta, queda «3 de 6 · Seguir».
2. **¿Qué hiciste?** Maquillaje, peinado, cejas. Su rol sale de acá: evita otro caso como F04, mostrada como peinado suyo.
3. **Título** descriptivo, sin nombres de personas, y una frase si quiere.
4. **¿Quién más trabajó?** Fotografía, peinado, estilismo, modelo, marca. Cada nombre lleva «puede aparecer», apagado.
5. **Permisos**, una vez para todo el trabajo: quién aparece, quién sacó las fotos, por dónde dijo que sí y cuándo. «Pedir permiso por WhatsApp» arma el mensaje. Sin permiso queda en borrador.
6. **Portada y orden:** arrastrar desde un agarre, o botones «Antes» y «Después».
7. **Ver cómo queda** y **Publicar**. La descripción para quien no ve se propone sola («Título, foto 2 de 6») y se puede mejorar.

| Pantalla | Qué se hace | Vacía dice | Etapa |
|---|---|---|---|
| **Inicio** | Consultas nuevas, permisos por vencer, cambios sin publicar, datos que faltan | «No hay nada pendiente. ¿Publicamos un trabajo?» | 1 |
| **Consultas** | Responder por WhatsApp, estado, nota, presupuesto, «No avanzó» con motivo, cargar una a mano | «Todavía no llegó ninguna. Las de Instagram las podés cargar acá» | 1 |
| **Trabajos** | Ordenar, destacar, editar, ocultar; categorías | «Tu portfolio empieza con un trabajo. Elegí las fotos» | 1 |
| Fotos | Permiso de cada una, dónde está puesta, **Retirar ya** | «Las fotos aparecen cuando cargás un trabajo» | 1 |
| Textos, servicios y preguntas | Un formulario por página; listas ordenables | Trae la semilla | 1 |
| Ajustes, seguridad y copias | Contacto, redes, buscadores, módulos; sesiones, acceso, personas, actividad; última copia | Dice qué falta y para qué sirve | 1 |
| Testimonios e Instagram | Cargar con constancia, ordenar | «Un comentario público no es un permiso. Pedíselo y cargalo acá» | 2 |
| Agenda | Sección 6 | «Acá van tus trabajos confirmados y las fechas en opción» | 2, apagada |

Reglas: guarda sola dos segundos después de escribir y dice «Guardado»; «Deshacer» durante ocho segundos después de ordenar, ocultar o borrar; confirma solo lo que no tiene vuelta; letra de 16 px o más y botones de 44. Sin constructor de páginas: Jenny cambia palabras y fotos, no la maqueta. Los avisos exigen [agregar el panel a la pantalla de inicio](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) *[Doc]*.

## 6. Calendario, turnos, clientas, presupuestos y confirmación

| Pieza | Versión mínima | Viene | Qué no haría |
|---|---|---|---|
| Consultas | Particular o profesional, con estados | **Prendida** | Adjuntos públicos |
| Presupuesto | Importe, qué incluye y hasta cuándo vale; abre WhatsApp con el texto | Prendido, solo interno | PDF, versiones o enlace propio hasta que una marca lo pida |
| Confirmación | Estado, mensaje con fecha, hora y lugar, y «Agregar a mi calendario» del iPhone | Prendida | Confirmar solo, cobrar seña o recordar por WhatsApp automático |
| Historial de una persona | Sus otras consultas, por teléfono o email | Prendido | Ficha de clienta: suma datos personales sin una necesidad probada |
| Agenda | Trabajos confirmados y opciones, por día o con horario | **Apagada**, también en el servidor; apagar no borra | Duraciones, traslados y grilla de media hora |
| Fechas públicas | Jenny marca «ya no tengo lugar»; el formulario avisa y deja consultar igual | **Apagada** | Calendario verde, amarillo y rojo: uno vacío resta, y uno lleno le cuenta su agenda a cualquiera |

## 7. Copias y restauración

| Qué | Dónde | Cada cuánto | Se guarda |
|---|---|---|---|
| Cada publicación | Tabla `versiones` | Siempre | 20 por documento |
| Historia de la base | Neon, [6 horas en el plan gratis](https://neon.com/docs/introduction/plans) *[Doc]* | Continua | No alcanza sola |
| Base completa, cifrada con `age` | GitHub Actions del repositorio privado | Diaria y antes de migrar | 30 días |
| Contenido sin consultas | Igual, y botón «Descargar copia» | Mensual | 12 meses |
| Fotos maestras | Segundo lugar fuera de Netlify *[A definir]* | Semanal, solo las nuevas | Mientras la foto esté en uso |

**Se prueba sola:** antes de cifrar, el mismo trabajo restaura en un PostgreSQL temporal, compara filas por tabla y corre las reglas de la sección 3; si algo no cierra, falla y avisa. Dos veces por año, un ensayo completo con la clave privada y las fotos. **Restaurar no puede revivir un permiso retirado:** cada retiro y cada supresión se anotan también fuera de la base, sin datos personales, y se vuelven a aplicar. Lo suprimido sale de las copias a los 30 días. En un servidor propio se reutilizan `ops/backup.sh`, `probar-restauracion.sh` y `restaurar.sh`.

## 8. La credencial expuesta

**Qué es.** La contraseña por defecto del panel viejo. **Dónde está:** en `Login.tsx`, `README.md` y `.env.example`, en todos los commits y en el tag de respaldo; y en el JavaScript público de `/admin/` *[Medido en la compilación local; producción no se pudo abrir]*. El repositorio es privado. Además, según `docs/seguridad.md` de Makeup by Ana, estuvo en cinco versiones de un informe y doce minutos en un enlace público. **Alcance real.** No da acceso a datos ni cambia el sitio que ven los demás: ese panel escribe en el navegador de quien entra. **El riesgo es que la misma clave, o una parecida, se use en otra cuenta.**

| Paso | Quién | ¿Autorización expresa? |
|---|---|---|
| 1. Hoy: ¿se usa en Netlify, GitHub, Instagram o el correo? Cambiarla ahí primero | Tomás y Jenny | No |
| 2. Sacar `/admin` de producción, con el valor por defecto y sus menciones. En el mismo despliegue, bajar F08, que sigue en `main` (`content.ts:202`) | Equipo | **Sí:** toca `main` |
| 3. En Netlify, borrar `NEXT_PUBLIC_JENNIFER_ADMIN_PASS` si existe, y los despliegues viejos: cada uno conserva su copia | Tomás | **Sí:** se pierden esas versiones para volver atrás |
| 4. El panel nuevo no tiene contraseña de fábrica. La regla de claves de Ana ya rechaza la expuesta y tres variantes *[Medido]*. `/admin` redirige a `/panel`, y la compilación falla si aparece una variable `NEXT_PUBLIC_` con nombre de clave | Equipo | No |
| 5. Limpiar el historial solo si el repositorio se hace público o suma gente. Reescribe commits y el tag | Tomás decide | **Sí** |

## 9. Plan de pruebas

| Tipo | Lo que no puede faltar |
|---|---|
| Unitarias y compilación | Claves (rechaza la expuesta, comparada por huella); código de seis cifras; mensaje de WhatsApp sin huecos; cada esquema acepta la semilla y rechaza enlaces `javascript:`; IP según plataforma. **Compilación:** las páginas públicas siguen estáticas, falla si la base no responde, ningún secreto en el paquete |
| Integración, PostgreSQL real | Los 38 casos del modelo. Las 26 pruebas de acceso de Ana. Publicar varios documentos: todos o ninguno. Restaurar una versión con una foto borrada. **Base caída: la consulta igual abre WhatsApp y el registro no tiene datos.** Módulo apagado: 404. Soporte no lee consultas. Suprimir por teléfono. Restaurar una copia, comparar y volver a aplicar los retiros |
| De punta a punta, Chrome y WebKit a 390 px | Publicar seis fotos y cortar la red en la tercera. Vista previa con y sin sesión. **Retirar: la foto no está en la página y su dirección da 404.** Ordenar con botones y teclado. Cero violaciones de la política. Sin JavaScript se ven titular, fotos y contacto |
| En Netlify (datos ficticios) y en un iPhone de verdad | Foto de 4 MB, procesado, IP real, purga por etiqueta, cookie `__Host-`, `proxy.ts`. HEIC de 48 MP, código del llavero, avisos, publicar con 4G |

## Lo que discuto

1. **«Que funcione en Netlify y también en un servidor propio».** Pagamos dos veces por una opción que no usamos. Para el panel, el servidor de Tomás es más simple: disco, copias con prueba de restauración y límites ya hechos, sin cupos ni base de terceros. A cambio, pone a tres proyectos en una misma máquina y pide un dominio. Sin dominio, Netlify. Pero uno solo.
2. **El brief se contradice con las fotos.** No se publica sin confirmar, y las diez que hay no están confirmadas. O arrancamos sin portfolio, o alguien firma la vía provisoria con fecha. Prefiero lo segundo, escrito y con vencimiento.
3. **«Cada foto lleva su estado»: son dos.** Que la modelo diga que sí no habilita la foto de un fotógrafo. Y el permiso de la foto no es permiso para el nombre.
4. **El calendario por horarios responde a Ana, no a lo que sabemos de Jenny.** Construirlo hoy sería inventarle horarios, duraciones y zonas. Lo más probable es que su agenda ya sea el calendario del iPhone *[A confirmar]*: el panel le suma el trabajo ahí, no compite.
5. **A medición y a portfolio.** Nada de contar clics en la base gratuita: Analytics o los registros de Netlify. Y los textos que Jenny no va a escribir necesitan un valor honesto por defecto, o no publica.
6. **Mi propio punto débil: un panel propio es la opción más cara de mantener.** Si nadie se compromete a revisar avisos una vez por mes y parchar en 48 horas cuando hay una falla grave, recomiendo lo contrario: sitio estático, contenido en el repositorio y consultas por WhatsApp. Es menos cómodo y no deja una puerta abierta.
