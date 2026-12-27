# SEO y posicionamiento comercial de Jenny Rojas

Versión vigente al 27/12/2026, con lo resuelto en [las decisiones del equipo](../debate/02-decisiones.md). No se activó publicidad, no se creó ninguna cuenta y no se gastó nada.

**Cómo leerlo.** `[?]` espera confirmación de Jenny. `DOMINIO` es la dirección definitiva. «La base» es el sitio nuevo (rama `base/sitio`): lo que digo de ella lo comprobé corriendo su código. Las páginas enlazadas no abren desde esta sesión: cito lo que resume el buscador, que trabaja desde EE. UU. No hay posiciones ni volúmenes de búsqueda porque no los pude medir.

## En diez líneas

1. **El sitio publicado le informa mal a Google:** declara 12 reseñas que no existen y dice que el original es otro dominio. El arreglo está listo y lo autoriza Tomás.
2. **Siete trabajos, cada uno con su dirección.** Hoy el portfolio es casi invisible: el HTML trae cinco portadas de categoría y ningún trabajo.
3. **Páginas:** Inicio, Portfolio, Servicios, Maquillaje, Producciones, Sobre Jenny, Contacto, Preguntas y Privacidad. Peinado y Cejas viven en Servicios; su página aparece sola, con tres trabajos que las respalden.
4. **Un trabajo entra a Google cuando Jenny contó algo** que la foto no dice. Hoy, ninguno.
5. **Zona:** «Buenos Aires» hasta que confirme. Después, «Palermo» en los títulos y «Las Cañitas» en el texto.
6. **Su firma va solo donde hay crédito,** también en el nombre de cada archivo de foto.
7. **Dominio:** `jennyrojas.com.ar`, y `jennyrojas.makeup` registrado el mismo día, redirigiendo. No pude comprobar si están libres.
8. **Ana y Jenny compiten.** Hace falta un acuerdo escrito antes de cualquier anuncio (sección 11).
9. **Se miden solo señales de contacto, y solo con la base prendida.** Un toque en WhatsApp no es una consulta. Google Analytics y los anuncios, después.
10. **A las producciones se llega por créditos y contactos:** la sección 9 vale más que la 8.

## 1. Punto de partida: el sitio publicado

| # | Qué está mal hoy | Dónde | Riesgo | Se corrige en |
|---|---|---|---|---|
| 1 | Dirección canónica, mapa del sitio e imagen para compartir apuntan a `jennyrojas.com.ar`; `.env.example` dice `jennifermakeup.com.ar` | `content.ts:371`, `layout.tsx:25`, `sitemap.ts:4`, `.env.example:7` | Google puede no mostrar la dirección publicada, y quien registre ese dominio recibe la señal. Si no responde, el enlace se comparte sin foto | Arreglo urgente |
| 2 | Valoración 5,0 con 12 reseñas; cuatro comentarios de Instagram como reseñas de cinco estrellas, uno de una colega | `SeoJsonLd.tsx:32-43` | Google [no muestra las reseñas que controla el propio negocio](https://developers.google.com/search/docs/appearance/structured-data/review-snippet) y desde julio prohíbe por escrito [las falsas](https://www.seroundtable.com/google-review-snippets-guidelines-update-41754.html). Puede ser [publicidad engañosa](https://abogados.com.ar/publicidad-prohibida-el-caso-de-la-publicidad-encubierta/30231): que lo vea un abogado | Arreglo urgente |
| 3 | Seis preguntas de la plantilla que no están en la página: seña, prueba, «2 a 6 meses» | `SeoJsonLd.tsx:50-58`, `content.ts:319-324` | Promesas falsas y [datos que la visitante no ve](https://developers.google.com/search/docs/appearance/structured-data/sd-policies). Ese resultado, además, [se retiró en mayo de 2026](https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957) | Arreglo urgente |
| 4 | Teléfono `+5491100000000`, TikTok vacío y un `BeautySalon` en «Capital Federal» | `SeoJsonLd.tsx:11-30` | Asocia a Jenny un contacto falso y un salón que no consta | Arreglo urgente |
| 5 | F01 se describe como «Jennifer, maquilladora profesional, trabajando con sus brochas», y cada trabajo arma un mensaje que saluda a «Jennifer» | `About.tsx:29`, `PortfolioExperience.tsx:157` | Nombre ajeno y una escena que no está en la foto | **Falta en el arreglo** |
| 6 | Cada clic de WhatsApp está programado como conversión | `analytics.ts:23-31` | Con anuncios prendidos, Google aprendería a comprar clics | Sitio nuevo |
| 7 | Los ocho trabajos viven detrás de un `#` y el mapa del sitio tiene una sola página | `PortfolioExperience.tsx:30-45`, `sitemap.ts:8` | Google, en general, [no indexa lo que va después del `#`](https://developers.google.com/search/docs/crawling-indexing/url-structure) | Sitio nuevo |
| 8 | La imagen para compartir dice 1200 × 630 y es de 1440 × 1920 y 483 KB | `layout.tsx:47` | Recorte imprevisible, o sin foto, en WhatsApp | Sitio nuevo |
| 9 | `/admin` está bloqueado en robots y lleva `noindex` | `robots.ts:11`, `admin/page.tsx:6` | [Se anulan entre sí](https://developers.google.com/search/docs/crawling-indexing/block-indexing), y robots publica dónde está el panel | Arreglo urgente |

**El arreglo urgente** (`scripts/arreglo-urgente.mjs`) está preparado y sin aplicar, porque toca `main`. Lo probé en una copia: además de esas filas, lleva los botones al Instagram de Jenny mientras falte su número y saca F08 y `/admin/`. Le falta la fila 5. Y si en Netlify está cargada la variable `NEXT_PUBLIC_SITE_URL`, le gana a la dirección corregida: hay que revisarla.

## 2. Mapa de páginas y búsquedas

**La oportunidad.** Las búsquedas por servicio las ocupan plataformas y estudios. Las cuatro artistas individuales que vio [el informe de competencia](../investigacion/02-competencia.md) aparecen con una sola dirección; Frúmboli, que está en Las Cañitas, tiene una página por servicio.

**Reglas.** Una página, una intención. Títulos y direcciones en castellano, porque así se titula quien aparece ([ejemplo](https://www.instagram.com/fida.makeup/): «Maquilladora Profesional en Buenos Aires»); «makeup, hair & brow artist» queda como firma. Las frases son hipótesis: se validan con el autocompletado de Google, el Planificador y Search Console. Nada aparece en Google hasta prender `indexable` en `contenido/textos.json`, el día del lanzamiento.

| Página | Quién busca y para qué | Frase principal | Secundarias a validar | Quién aparece hoy | En Google |
|---|---|---|---|---|---|
| `/` | Ya oyó de Jenny, o busca una profesional | jenny rojas makeup | maquilladora en {zona}, makeup artist buenos aires | Su Instagram y otras Jenny Rojas | Sí |
| `/portfolio/` | Quiere ver si le gusta el estilo | portfolio jenny rojas | maquillaje de color, look de noche | — | Sí |
| `/portfolio/{trabajo}/` | Llega por Google Imágenes o por un crédito | el maquillaje descripto | color, acabado, ocasión | — | Cuando Jenny contó algo |
| `/servicios/` | Quiere saber qué hace Jenny | servicios jenny rojas | maquillaje y peinado {zona}, diseño de cejas {zona} | [Coni Suárez](https://www.conisuarez.com/servicios); en cejas, [Niki Beauty Bar](https://nikibeautybar.com/perfilado-de-cejas/) y [Fresha](https://www.fresha.com/lp/en/tt/brow-lamination/in/ar-buenos-aires) | Sí |
| `/maquillaje/` | Tiene una fecha | maquillaje profesional {zona} | maquillaje social, para eventos, para fotos | [Airbnb](https://es-l.airbnb.com/services/7265105), [AgendaPro](https://agendapro.com/mp/ar/maquillaje-buenos-aires), [Frúmboli](https://www.bettinafrumboli.com/servicios/maquillaje-y-peinado-para-sociales) | Sí |
| `/producciones/` | Marca, fotógrafo, productora, agencia o creadora | maquilladora para producciones | para sesión de fotos, campaña, lookbook, contenido | Airbnb, Behance, [Frúmboli](https://www.bettinafrumboli.com/servicios/maquillaje-para-campanas-y-desfiles), [Sil De Marcos](https://www.sildemarcos.com/) | Sí, si confirma que las toma `[?]` |
| `/sobre-jenny/` | Quiere saber quién es | jenny rojas maquilladora | brow artist buenos aires | — | Cuando estén sus palabras |
| `/contacto/` | Va a escribir | jenny rojas contacto | whatsapp, mail | — | Sí |
| `/preguntas/` y `/privacidad/` | Ya está adentro | — | — | — | No |

**Peinado y Cejas** son un párrafo en `/servicios/`. `/peinado/` y `/cejas/` aparecen solas con tres trabajos publicados que acrediten ese oficio a Jenny; hoy hay cero. Mostrarlas en Google se prende aparte. **No se crean** hasta que confirme: novias, clases, eventos, contenido para redes e inglés, aunque a las productoras de afuera hoy les responde [un servicio estadounidense](https://assignmentdesk.com/services/makeup-artists/buenos-aires-argentina-video-production-camera-crew). Los filtros del portfolio esperan doce trabajos. **Nunca una página por barrio:** Google las trata como [páginas puerta](https://developers.google.com/search/docs/essentials/spam-policies).

**Textos vigentes,** copiados de `contenido/textos.json`. Medidos: ningún título pasa los 60 caracteres ni ninguna descripción los 155.

| Página | Título | Descripción | H1 |
|---|---|---|---|
| Inicio | Jenny Rojas Makeup \| Maquilladora en Buenos Aires | Maquillaje para eventos, producciones y contenido en Buenos Aires. Mirá los trabajos de Jenny Rojas de cerca y consultale por WhatsApp. | Makeup, hair & brow artist en Buenos Aires |
| Portfolio | Portfolio de maquillaje \| Jenny Rojas, Buenos Aires | Trabajos de maquillaje de Jenny Rojas: sombras de color, cejas peinadas, labios y un look de noche, con acercamientos de ojos, piel y labios. | Trabajos |
| Servicios | Maquillaje, peinado y cejas en Buenos Aires \| Jenny Rojas | Qué hace Jenny Rojas en maquillaje, peinado y cejas, de qué depende el valor y cómo consultarle, en Buenos Aires. | Servicios |
| Maquillaje | Maquillaje profesional en Buenos Aires \| Jenny Rojas | Maquillaje para eventos, sesiones de fotos y grabaciones. Mirá trabajos reales de cerca y contale a Jenny qué necesitás y para qué día. | Maquillaje en Buenos Aires |
| Producciones | Maquilladora para producciones en Buenos Aires \| Jenny Rojas | Maquillaje para fotografía, moda, video y contenido para redes. Mandá fecha, locación y cantidad de personas, y pedí presupuesto. | Maquillaje para producciones |
| Sobre Jenny | Quién es Jenny Rojas, maquilladora en Buenos Aires | Jenny Rojas es makeup, hair & brow artist en Buenos Aires. Mirá sus trabajos y escribile para tu fecha o tu producción. | Jenny Rojas |
| Contacto | Contacto \| Jenny Rojas Makeup, Buenos Aires | Escribile a Jenny por WhatsApp para maquillaje, peinado o cejas. Si es una producción, mandá fecha, locación y cantidad de personas. | Consultas y producciones |
| Preguntas | Preguntas frecuentes \| Jenny Rojas Makeup | Cómo consultar una fecha, de qué depende el valor y qué mandar si es para una producción con Jenny Rojas, en Buenos Aires. | Preguntas |
| Privacidad | Privacidad \| Jenny Rojas Makeup | Qué datos guarda el sitio de Jenny Rojas cuando consultás, para qué se usan y cómo pedir que se borren. | Privacidad |
| Peinado, cuando exista | Peinado en Buenos Aires \| Jenny Rojas | Consultale a Jenny Rojas por un peinado, solo o junto con el maquillaje, para tu evento o tu producción en Buenos Aires. | Peinado en Buenos Aires |
| Cejas, cuando exista | Cejas en Buenos Aires \| Jenny Rojas | Cejas peinadas y definidas como parte del maquillaje. Mirá primeros planos reales y consultale a Jenny Rojas por las tuyas. | Cejas en Buenos Aires |

**Los siete trabajos,** copiados de `contenido/proyectos.json`. En pantalla va el título corto con la frase descriptiva debajo.

| `/portfolio/…/` | Título corto | Título para Google | Fotos | Ancla vieja |
|---|---|---|---|---|
| `sombra-lila-metalizada` | Lila metalizado | Maquillaje con sombra lila metalizada \| Jenny Rojas | F03 | `#proj-pr-sofi` |
| `cejas-hacia-arriba` | Cejas hacia arriba | Cejas peinadas y delineado en punta \| Jenny Rojas | F10 | `#proj-pr-cami` |
| `labio-coral-a-pincel` | Coral a medio pintar | Labio coral aplicado con pincel \| Jenny Rojas | F09 y F06 | `#proj-pr-soft-glam` |
| `piel-satinada` | Piel satinada | Maquillaje de día con piel satinada \| Jenny Rojas | F04 | `#proj-pr-caro` |
| `labio-cacao-de-noche` | Labio cacao, de noche | Maquillaje de noche con labio cacao \| Jenny Rojas | F05 | `#proj-pr-china` |
| `labio-rosa-ladrillo` | Rosa ladrillo | Labio rosa ladrillo con gloss \| Jenny Rojas | F02 | `#proj-pr-glam-luminoso` |
| `rubor-alto-y-linea-corta` | Línea corta y rubor alto | Rubor alto y línea corta, de frente y perfil \| Jenny Rojas | F07 | `#proj-pr-nude-glow` |

**Si Jenny confirma Las Cañitas,** cambian cuatro páginas. Peinado y Cejas, cuando existan, siguen la misma regla: «en Palermo, CABA». Producciones no cambia, porque un equipo se busca en la ciudad y no en un barrio.

| Página | Título | Descripción | H1 |
|---|---|---|---|
| Inicio | Jenny Rojas Makeup \| Maquilladora en Palermo, Buenos Aires | Maquillaje para eventos, producciones y contenido en Las Cañitas, Palermo. Mirá los trabajos de Jenny Rojas de cerca y consultale por WhatsApp. | Makeup, hair & brow artist en Palermo, Buenos Aires |
| Servicios | Maquillaje, peinado y cejas en Palermo, CABA \| Jenny Rojas | Qué hace Jenny Rojas en maquillaje, peinado y cejas, de qué depende el valor y cómo consultarle, en Las Cañitas, Palermo. | Servicios |
| Maquillaje | Maquillaje profesional en Palermo, CABA \| Jenny Rojas | Maquillaje para eventos, sesiones de fotos y grabaciones en Las Cañitas, Palermo. Mirá trabajos de cerca y contale a Jenny para qué día es. | Maquillaje en Palermo |
| Sobre Jenny | Quién es Jenny Rojas, maquilladora en Palermo, CABA | Jenny Rojas es makeup, hair & brow artist en Las Cañitas, Palermo. Mirá sus trabajos y escribile para tu fecha o tu producción. | Jenny Rojas |

**Tres cambios que propongo:**
- `rubor-alto-y-linea-corta`: «Maquillaje con rubor alto y delineado corto | Jenny Rojas» (57). Nadie busca «línea corta», y «de frente y perfil» describe la foto y no el maquillaje.
- H1 del Portfolio: «Trabajos de maquillaje» en lugar de «Trabajos», que no dice de qué.
- H1 de Inicio: nombre, oficio y ciudad en el mismo `<h1>`, aunque sea en letra chica. En la base falta el nombre; en la propuesta D, las tres cosas.

**Por qué «Palermo» y no «Las Cañitas» en los títulos:** Palermo es el barrio oficial y ocupa [toda la Comuna 14](https://buenosaires.gob.ar/gcaba_historico/gobierno/gestion-comunal/comunas/comuna-14); Las Cañitas es [un nombre de uso, sin límite oficial](https://billiken.lat/interesante/sabias-que-hay-diecinueve-sub-barrios-no-oficiales-dentro-de-palermo-caba/). **El nombre no alcanza solo:** el buscador devuelve otras Jenny Rojas (una productora musical, creadoras, una ingeniera), así que el oficio y la ciudad lo acompañan siempre.

## 3. SEO de imágenes y de trabajos

- **Qué abre un trabajo a Google.** El campo `relato`: dos o tres frases de Jenny sobre qué le pidieron y cómo lo resolvió. Lo demás ya lo escribimos nosotros mirando la foto.
- **Nombre del archivo.** `sombra-lila-metalizada-maquillaje-jenny-rojas-1-completa-1800.c8c0acd9.webp`: trabajo, firma, foto y encuadre. La firma va solo en trabajos acreditados a ella; los de F01 y F11, que nadie le acredita, no se publican ni se generan. En tres de los siete (coral, rosa ladrillo y rubor alto) el único respaldo es la web vieja: los tiene que confirmar.
- **Texto alternativo.** Dice qué maquillaje es y qué se ve, sin elogios, sin nombres y sin suponer la ocasión. Está escrito para las diez fotos.
- **Crédito dentro del archivo.** Según [IPTC](https://iptc.org/standards/photo-metadata/quick-guide-to-iptc-photo-metadata-and-google-images/), Google Imágenes toma autor y derechos de los datos de la foto, no del código de la página; [Google](https://developers.google.com/search/docs/appearance/structured-data/image-license-metadata) documenta las dos vías. De los 388 archivos que genera la base, ninguno lo lleva, y todavía no hay un crédito verificado. Con el primero se agrega: lo probé con `withXmp()` y viaja en JPG, WebP y AVIF por 0,6 KB.
- **Formato y mapa de imágenes.** WebP como principal y AVIF como mejora, porque hay [un caso](https://support.google.com/webmasters/thread/412543124/avif-support-in-google-image-search?hl=en) de AVIF que Google nunca indexó. El mapa del sitio ya suma las fotos de cada trabajo abierto.
- **Imagen para compartir.** Una por trabajo, de 27 a 76 KB: lejos de los 300 KB en los que hay informes de cortes en WhatsApp ([Meta pide 600](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/)). La de cejas (950 × 499) y la de rubor alto (1037 × 544) son más chicas que el resto: no se agrandan, se piden los originales.
- **Entrenamiento de IA.** La base bloquea `Google-Extended`, `GPTBot` y `CCBot`: son caras de otras personas, y [no cambia la aparición en el buscador](https://developers.google.com/crawling/docs/google-extended).

## 4. Datos estructurados veraces

**Regla:** se declara solo lo que la página muestra. Un dato que falta no sale vacío: no sale. **Hay negocio local** (`BeautySalon`) solo si Jenny recibe en un lugar propio y publica la dirección, porque Google exige [`address`, la ubicación física](https://developers.google.com/search/docs/appearance/structured-data/local-business). Si va a domicilio o a locación, atiende en el espacio de otra persona o prefiere no publicar dónde, es una persona (`Person`) que presta servicios (`Service`).

Salen de `src/lib/seo.ts`. En orden: Inicio, Maquillaje, un trabajo con dos créditos verificados, Sobre Jenny y, solo con dirección publicada, el estudio.

```json
{"@context":"https://schema.org","@graph":[
{"@type":"WebSite","@id":"https://DOMINIO/#sitio","url":"https://DOMINIO/","name":"Jenny Rojas Makeup","alternateName":"Jenny Rojas","inLanguage":"es-AR"},
{"@type":"Person","@id":"https://DOMINIO/#jenny","name":"Jenny Rojas","jobTitle":"Makeup, hair & brow artist","url":"https://DOMINIO/sobre-jenny/","knowsAbout":["Maquillaje","Peinado","Cejas"],"sameAs":["https://www.instagram.com/jennyrojas.makeup/"]}]}
```
```json
{"@context":"https://schema.org","@graph":[
{"@type":"Service","@id":"https://DOMINIO/maquillaje/#servicio","name":"Maquillaje en Buenos Aires","serviceType":"Maquillaje","url":"https://DOMINIO/maquillaje/","provider":{"@type":"Person","@id":"https://DOMINIO/#jenny","name":"Jenny Rojas"}},
{"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Inicio","item":"https://DOMINIO/"},{"@type":"ListItem","position":2,"name":"Maquillaje","item":"https://DOMINIO/maquillaje/"}]}]}
```
```json
{"@context":"https://schema.org","@graph":[
{"@type":"CreativeWork","@id":"https://DOMINIO/portfolio/sombra-lila-metalizada/#trabajo","name":"Lila metalizado","description":"Un lila casi plata que rodea el ojo, delineado negro y un labio con más borde que color.","genre":"Maquillaje","url":"https://DOMINIO/portfolio/sombra-lila-metalizada/","creator":{"@type":"Person","@id":"https://DOMINIO/#jenny","name":"Jenny Rojas"},"contributor":[{"@type":"Role","roleName":"Peinado","contributor":{"@type":"Person","name":"[quien peinó]"}},{"@type":"Role","roleName":"Fotografía","contributor":{"@type":"Person","name":"[quien fotografió]"}}],"image":{"@id":"https://DOMINIO/portfolio/sombra-lila-metalizada/#foto-1"}},
{"@type":"ImageObject","@id":"https://DOMINIO/portfolio/sombra-lila-metalizada/#foto-1","contentUrl":"https://DOMINIO/fotos/sombra-lila-metalizada-maquillaje-jenny-rojas-1-completa-2016.ccc262c7.webp","creator":{"@type":"Person","name":"[quien fotografió]"},"creditText":"Foto: [quien fotografió]. Maquillaje: Jenny Rojas"},
{"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Inicio","item":"https://DOMINIO/"},{"@type":"ListItem","position":2,"name":"Portfolio","item":"https://DOMINIO/portfolio/"},{"@type":"ListItem","position":3,"name":"Lila metalizado","item":"https://DOMINIO/portfolio/sombra-lila-metalizada/"}]}]}
```
```json
{"@context":"https://schema.org","@type":"ProfilePage","url":"https://DOMINIO/sobre-jenny/","inLanguage":"es-AR","mainEntity":{"@type":"Person","@id":"https://DOMINIO/#jenny","name":"Jenny Rojas","jobTitle":"Makeup, hair & brow artist","url":"https://DOMINIO/sobre-jenny/","knowsAbout":["Maquillaje","Peinado","Cejas"],"sameAs":["https://www.instagram.com/jennyrojas.makeup/"]}}
```
```json
{"@context":"https://schema.org","@type":"BeautySalon","@id":"https://DOMINIO/#estudio","name":"Jenny Rojas Makeup","url":"https://DOMINIO/","founder":{"@type":"Person","@id":"https://DOMINIO/#jenny","name":"Jenny Rojas"},"address":{"@type":"PostalAddress","streetAddress":"[calle y número]","addressLocality":"Buenos Aires","addressCountry":"AR"}}
```

- **El autor de la foto no es Jenny.** En `ImageObject`, `creator` es quien fotografió; ella es la autora del maquillaje (`CreativeWork`). Sin ese nombre, la imagen no se declara. Hoy, sin créditos verificados, cada trabajo sale solo con su primera parte y las migas.
- **Se agregan al confirmarse:** retrato, teléfono y mail, zona (`areaServed`), créditos y dirección.
- **Nunca:** puntajes, reseñas, preguntas marcadas, rango de precios, premios, el nombre de quien posa ni una licencia de la foto, que invita a terceros a pedirla. Para las respuestas con IA [no hace falta ningún marcado especial](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).

## 5. SEO local

| Dónde atiende Jenny `[?]` | Perfil de Negocio de Google | Datos estructurados | En el sitio |
|---|---|---|---|
| Lugar propio, con cartel y horario | Dirección a la vista | `BeautySalon` | Dirección, horarios y cómo llegar |
| Su casa o un lugar sin cartel | [Dirección oculta](https://support.google.com/business/answer/9157481): Google pide [cartel permanente](https://support.google.com/business/answer/2853879) para mostrarla | `Person` y `Service` | «Las Cañitas, con turno. La dirección se pasa al confirmar» |
| A domicilio o en locación | Hasta 20 zonas por nombre de barrio o localidad, nunca un radio | `Person` y `Service` con `areaServed` | Zonas y traslado |
| Espacio de otra persona | Dirección oculta. Una oficina compartida [exige cartel y personal propios](https://support.google.com/business/answer/3038177) | `Person` y `Service` | No se nombra el lugar sin permiso |

- **Cómo se crea.** Con la cuenta de Google de Jenny y el nombre con el que firma, sin agregar barrio ni palabras clave. Categoría: la que ofrezca el editor al escribir «maquill»; no pude confirmar cómo figura en castellano. Enlace: `https://DOMINIO/?utm_source=google&utm_medium=organic&utm_campaign=perfil`. Se verifica [con un video](https://support.google.com/business/answer/14271705) de sus herramientas y la calle, sin caras ajenas. Sirve para clientas: una productora no contrata por el mapa.
- **Instagram también posiciona.** Campo Nombre: «Jenny Rojas · Maquilladora Buenos Aires». Cuenta profesional y pública, con la opción de aparecer en buscadores prendida: desde julio de 2025 [Google puede mostrar esas publicaciones](https://ppc.land/instagrams-google-indexing-creates-new-seo-opportunities-but-challenges/).

**Qué pedirle a Jenny.** Lo general ya está en [para-jenny.md](../para-jenny.md). Para el Perfil faltan cuatro cosas: (1) si el lugar tiene cartel y horario, y si se publica la dirección; (2) hasta dónde va y si cobra traslado; (3) si firma «Jenny Rojas» o «Jenny Rojas Makeup»; (4) si ya tiene un Perfil de Google o una página de Facebook.

**Reseñas.** Se piden a todas las clientas, al día siguiente y una sola vez. [La política de Google](https://support.google.com/contributionpolicy/answer/7400114) prohíbe ofrecer algo a cambio, pedirles solo a las contentas y dictar qué escribir. A fotógrafos y productoras se les piden dos líneas por mail con nombre, rol y permiso: van al sitio como texto, sin estrellas ni marcado.
> Hola {nombre}, gracias por la confianza. Si tenés un minuto, podés contar tu experiencia en Google: {enlace}. Escribí lo que quieras, también si algo se puede mejorar. Jenny

## 6. Redirecciones y dominio

| Dirección actual | Va a | Estado |
|---|---|---|
| `/` y `/portfolio/` | Quedan igual, con barra final | Hecho |
| `/portfolio/#proj-…` | Su trabajo, según la tabla de la sección 2 | Hecho en el navegador, porque el `#` no llega al servidor. Sin JavaScript se ve el portfolio completo |
| `/portfolio/#cat-…`, `/#sobre-mi`, `/#servicios` | La misma página, desde arriba | No hace falta nada |
| 30 direcciones de `/images/…jpg` | La página de su trabajo. Tres, de F01 y F12, a `/portfolio/` | Hecho, con código 308, que para Google [equivale al 301](https://developers.google.com/search/docs/crawling-indexing/301-redirects) |
| Las dos de F08 y los `mk-*.svg` | Nada: 404 | Hecho. Si aparecen en Google, se pide la baja en Search Console |
| `/admin/` | Nada: 404 | Hecho. Antes, exportar lo que alguien haya guardado en ese panel |
| `portafoliojenny.netlify.app/…` | `https://jennyrojas.com.ar/…`, misma página | **Falta:** 301 forzado en `netlify.toml`, el día que se conecte el dominio |

Las redirecciones se mantienen [un año como mínimo](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes). **No se borra ni se renombra el sitio en Netlify:** el nombre podría quedar libre para otra persona. La vista previa lleva `noindex`, pero no contraseña: el enlace no se difunde.

| Dominio | Para qué | Costo, según el buscador |
|---|---|---|
| **`jennyrojas.com.ar`** | Dirección principal. Se lee como una web, le [indica el país a Google](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites) y sirve para los tres oficios | [$8.500 por año](https://nic.ar/es/dominios/aranceles) |
| **`jennyrojas.makeup`** | Se registra el mismo día y redirige. Es, letra por letra, su usuario de Instagram: en manos de otra persona permite hacerse pasar por ella. Como principal confunde, porque quien lo lee en un crédito abre Instagram, y la terminación [no suma en Google](https://developers.google.com/search/blog/2015/07/googles-handling-of-new-top-level) | [Unos US$ 2 el primer año y entre 15 y 18 después](https://www.ovhcloud.com/en/domains/tld/makeup/) |
| `portafoliojenny.netlify.app` | Sigue viva, redirigiendo | Nada |

**Antes de comprar:** si están libres (nic.ar está bloqueado desde esta sesión: **no lo sé**); si alguno lo tiene alguien, quién es, porque el código viejo ya usa el primero; y si antes hubo otro sitio ahí. Los registra Jenny a su nombre, no Tomás ni quien programe.

## 7. Medición

**Sin base no se mide nada:** ni cookie ni contador. El mensaje llega con «(web: cejas)», así que Jenny sabe de qué página vino y nada más. **Con la base prendida** se guardan solo señales de contacto, con cinco datos: tipo, página, canal, campaña y código. Nunca nombre, teléfono, mail ni texto libre.

| Escalón | Qué lo marca en la base | Qué es | Más adelante, en Google |
|---|---|---|---|
| Tocó para escribir | `whatsapp_click`, con su código, y `email_click` | **Señal.** No sabemos si escribió | Secundaria |
| Salió a una red | `instagram_click`, `tiktok_click` | Una salida, no un logro | No se envía |
| **Consulta recibida** | `consulta_enviada`, cuando el servidor guarda un pedido, o Jenny la pasa a «En conversación» | **Conversión** | `generate_lead` |
| Presupuestada | Jenny la pasa a «Presupuestada» | Conversión, cuando haya volumen | `qualify_lead` |
| Trabajo confirmado | Jenny la pasa a «Confirmada» | Resultado | `close_convert_lead` |

- **Del enlace a la consulta.** Una cookie propia recuerda noventa días desde dónde llegó la persona, y un código une el mensaje con esa visita: «(web: cejas · MJKRE6)». Así se sabe qué campaña trajo una consulta de WhatsApp.
- **Enlaces de campaña,** probados con `atribucion.ts`: `utm_source=instagram&utm_medium=social&utm_campaign=bio` (o `historia`, con `utm_content={trabajo}`) y `utm_source=recomendacion&utm_medium=mensaje&utm_campaign=primer-contacto`.
- **No hay «consultas cada cien visitas»:** para eso habría que contar visitas. Se mira cuántas consultas trae cada canal y cuántas terminan en trabajo.
- **Google Analytics, recién al evaluar anuncios, con dos cuidados.** Su medición mejorada registra [la dirección completa de cada enlace de salida](https://support.google.com/analytics/answer/9216061), y la de WhatsApp lleva el nombre y la fecha que escribió la clienta: se apagan «clics salientes» e «interacciones con formularios» y se oculta [el parámetro `text`](https://support.google.com/analytics/answer/13544947). Y el consentimiento: todo denegado para Europa, Reino Unido, Suiza y quien pide no ser rastreado ([política de Google](https://www.google.com/about/company/user-consent-policy-help.html)); en Argentina se mide y se avisa en Privacidad; publicidad personalizada, nunca. La Ley 25.326 sigue vigente, [según una guía](https://sekit.ai/es/ley-25326); no encontré una norma argentina específica sobre cookies.

**Orden:** (1) hoy, Instagram como [propiedad de Search Console](https://support.google.com/webmasters/answer/17148418), desde el usuario de Jenny, porque [no recupera datos anteriores](https://developers.google.com/search/blog/2026/12/search-console-api-ai-platforms); (2) el sitio actual, como «prefijo de URL»; (3) con el dominio, propiedad por DNS y mapa del sitio; (4) la base, y desde ese día 60 de registro; (5) Google Analytics; (6) anuncios, con aprobación escrita, importando los estados por [Data Manager](https://developers.google.com/ads/blog/posts/2026/05/changes-to-offline-click-conversion). Las cuentas son de Jenny; Tomás tiene acceso.

**Lo que falta en la base,** comprobado hoy:
- `src/content/semilla.ts:60` fija `index: false`: en el lanzamiento sin panel, un trabajo con `relato` igual no se abre a Google.
- `src/app/robots.ts:8` prohíbe todo mientras `indexable` está apagado. Es el error de la fila 9: Google no puede leer el `noindex` ni las redirecciones. Alcanza con el `noindex`.
- `src/lib/seo.ts:56` mandaría a Google el nombre de quien posa apenas se verifique ese crédito. Hay que excluir «En la foto».
- `src/lib/seo.ts:12` declara 1200 × 630 para todas las imágenes de compartir, y dos miden menos.

## 8. Google Ads: diseñado y apagado

**Nada se prende sin** el acuerdo de la sección 11, aprobación escrita de Tomás, WhatsApp real con respuesta en el día hábil, 60 días de consultas en la base y permiso documentado de quienes aparecen en la página de destino.

| Campaña y público | Palabras: [exacta], "frase" | Negativas propias | Destino | Además, se prende cuando |
|---|---|---|---|---|
| Marca | [jenny rojas makeup], [jenny rojas maquilladora] | — | `/` | Otro anunciante compre su nombre |
| Maquillaje, clientas | [maquilladora palermo], [maquilladora las cañitas], "maquillaje social palermo" | campaña, editorial, peinado | `/maquillaje/` | Zona, modalidad y un valor «desde» publicados |
| Maquillaje y peinado, clientas | [maquillaje y peinado palermo], "maquillaje y peinado para evento" | peluquería, corte, color, alisado | `/peinado/` | Exista esa página |
| Cejas, clientas | [diseño de cejas palermo], "perfilado de cejas palermo" | henna, micropigmentación | `/cejas/` | Exista esa página, con lugar fijo y turnos. Si no, nunca |
| Producciones, equipos | [maquilladora para producciones], "maquilladora para sesión de fotos", "maquilladora para campaña" | evento, fiesta, cumpleaños | `/producciones/` | Cuatro trabajos con créditos verificados |
| Producciones, exterior | [hair and makeup artist buenos aires], "makeup artist buenos aires" | bridal, wedding, course | `/en/` | Jenny trabaje en inglés |

- **Negativas de toda la cuenta:** lo que se reserve Ana (zona oeste y sus localidades, novia, casamiento, 15, pestañas, curso); «busco trabajo», empleo, sueldo, carrera, escuela, cómo, tutorial, ideas, comprar, venta, «set de maquillaje», paleta, uñas, microblading, infantil, caracterización; y nombres de famosas («maquilladora de…»).
- **Configuración:** solo Búsqueda; ubicación por [presencia](https://support.google.com/google-ads/answer/1722038), que no es lo que viene marcado; sin socios ni Display. AI Max, concordancia amplia y textos automáticos, apagados: desde septiembre de 2026 [los dos últimos pasan solos a AI Max](https://seroundtable.com/google-ads-migrate-ai-max-sep1-41829.html).
- **Ninguna creadora ni famosa en los anuncios,** ni por nombre ni por foto. Google [suspende la cuenta sin aviso](https://support.google.com/adspolicy/answer/15938071) a quien sugiere un vínculo con una figura pública sin permiso probado. Usar una foto en publicidad es otro permiso: la base lo guarda aparte.
- **Anuncio, clientas.** Títulos: Maquilladora en Palermo · Maquillaje en Las Cañitas · Jenny Rojas Makeup · Maquillaje para tu evento · Mirá trabajos reales · Consultá tu fecha. Descripciones: «Mirá los trabajos de Jenny Rojas de cerca y contale qué necesitás y para qué día.» · «Maquillaje para eventos, sesiones de fotos y grabaciones. Consultá por tu fecha.»
- **Anuncio, producciones.** Títulos: Maquilladora para producciones · Makeup artist en Buenos Aires · Fotografía, moda y contenido · Portfolio con créditos · Mandá fecha y locación · Pedí presupuesto. Descripciones: «Mandá fecha, locación y cantidad de personas y recibí un presupuesto para tu producción.» · «Portfolio con los créditos de cada equipo. Fotografía, moda y contenido en Buenos Aires.»
- **Presupuesto, solo el método.** Tope por clic = ganancia por trabajo × parte que Jenny acepta invertir × (consultas ÷ clics) × (trabajos ÷ consultas). La ganancia la da ella y las dos tasas salen del registro propio, no de promedios. El [Planificador](https://support.google.com/google-ads/answer/7337243) da el rango de puja: si el valor bajo, con impuestos, supera el tope, esa campaña no se prende. Primera prueba: una sola campaña y el costo de 100 clics.

## 9. Otras vías para conseguir colaboraciones

| Vía | Dónde empezar | Qué ofrecer |
|---|---|---|
| Quienes ya trabajaron con ella | Las cuatro publicaciones con crédito y, si Jenny confirma que es ella, las notas de Gente de 2023 que cita el informe de competencia | El trabajo con crédito completo y enlace a su perfil |
| Fotógrafos | Los que acreditan a peinadores con quienes ya coincidió; unos 50 de e-commerce en [Tiendanube](https://www.tiendanube.com/especialistas/servicios/fotografia) | Una prueba de belleza, con el uso de las fotos por escrito |
| Marcas de indumentaria y productoras de moda | Las que publican lookbook y nombran al equipo | Tres trabajos parecidos y disponibilidad para la próxima temporada |
| Agencias de modelos | [MM Model Management](https://caras.perfil.com/noticias/empresas-y-protagonistas/nace-mm-model-management-agency.phtml), nueva en 2026 según Caras; [Multitalent](https://fashionmodeldirectory.com/agencies/multitalent-agency) y otras del directorio, a verificar | Maquillaje para books y fotos de presentación |
| Agencias de creadoras | [Bogie World](https://mercado.com.ar/marketing/bogie-world-se-presenta-como-la-nueva-agencia-argentina-especializada-en-influencers-y-creadores-de-contenido), [Be Influencers](https://www.cancilleria.gob.ar/en/argentina-creativa-directories/marketing-advertising-communication/be-influencers) | Maquillaje para grabaciones y lanzamientos |
| Publicidad filmada | Productoras. Hay [escala sindical](https://www.sicacine.org.ar/docs/Escala%20Salarial%20Publicidad%20Octubre%202026.pdf): según el buscador, en octubre y noviembre de 2026 eran $273.789 brutos por 8 horas de maquillaje y $414.692 con peinado. Sirve de piso para presupuestar; hay que ver la vigente | Portfolio de cámara |
| Directorio de la Ciudad | [Guía de profesionales de la Buenos Aires Film Commission](https://bafc.buenosaires.gob.ar/); confirmar que siga abierta | Ficha con enlace a `/producciones/` |
| Bancos de créditos | [Behance](https://help.behance.net/hc/en-us/articles/204483494-Guide-Co-owning-And-Crediting), que acredita al equipo; [Kavyar](https://kavyar.com/edith-magazine/submissions/instagram-feature), para mandar editoriales a revistas; [models.com](https://help.models.com/article/13/how-does-the-database-work) más adelante, porque pide trayectoria | Tres trabajos con créditos verificados |

**De Instagram al portfolio,** siempre con enlace al trabajo y no a Inicio: carrusel «quiénes hicimos esta foto»; primer plano de ojos o cejas con la explicación; la preparación de la piel, con sus manos en cuadro; «armo equipo para…», con fecha.

**Primer contacto.** Escribe Jenny. A quien ya trabajó con ella, con los mensajes de [autorizaciones.md](../contenido/autorizaciones.md), que piden permiso y crédito juntos. Al resto, un mensaje, un recordatorio a los diez días y se deja ahí.
> - **A un fotógrafo.** Hola {nombre}, soy Jenny Rojas, makeup, hair & brow artist de Buenos Aires. Vi {trabajo} y me gustó {algo concreto}. Quiero armar una prueba de belleza, primer plano y luz simple. Acá hay algo parecido mío: {enlace}. ¿Te interesa que busquemos fecha? Dejamos por escrito para qué usa las fotos cada uno.
> - **A una marca, productora o agencia.** Hola {nombre}, soy Jenny Rojas, maquillo para fotografía y contenido. Vi {campaña} y creo que puedo sumar. Tres trabajos parecidos: {enlaces}. Si están armando equipo, decime fechas y cantidad de personas y te paso presupuesto.

## 10. Primeros 90 días

| Cuándo | Qué | Quién | Funcionó si (metas propuestas, no pronósticos) |
|---|---|---|---|
| Semana 1 | Arreglo urgente, WhatsApp real, Instagram en Search Console, campo Nombre | Equipo; autoriza Tomás; Jenny | Un mensaje de prueba le llega; la prueba de Google no ve reseñas |
| Semana 1 | Las respuestas de `para-jenny.md` y los dos dominios | Jenny y Tomás | Ninguna queda en blanco; los dominios están a su nombre |
| Semanas 2 y 3 | Los dos permisos de cada foto | Jenny | Tres trabajos con permiso, que es el mínimo para publicar |
| Semana 4, si Tomás aprueba | Lanzamiento sin panel: `indexable` prendido, regla de `netlify.app`, mapa del sitio en Search Console | Equipo | Las direcciones viejas responden en un salto; Inicio y Portfolio, en Google a los 15 días |
| Semana 5 | Perfil de Negocio y video | Jenny | Perfil verificado |
| Semanas 5 a 8 | Quince contactos y dos pruebas de fotos | Jenny | Cinco respuestas y una fecha. Con menos de tres, se cambia el mensaje, no la lista |
| Semanas 5 a 12 | Un trabajo por semana: Jenny lo cuenta y lo publica en Instagram con enlace | Jenny y equipo | Los siete, abiertos a Google |
| Cuando alguien se ocupe de mantenerlo | El panel y la base | Equipo | Arrancan los 60 días de registro |
| Semana 13 | Decidir panel, inglés y si vale la pena evaluar anuncios | Tomás y Jenny | Hay una decisión escrita |

## 11. Ana y Jenny: qué se reparten

Ana (Makeup by Ana) y Jenny son dos profesionales independientes, y las dos webs las lleva la misma persona. Compiten en algunas búsquedas: tienen que saberlo por Tomás, y no por encontrarse con el anuncio de la otra. Esta sección se les muestra igual a las dos.

| Búsqueda | Ana, según su sitio | Jenny | Propuesta |
|---|---|---|---|
| Maquilladora para producciones, sesión de fotos, campaña | «Producciones, moda y pasarelas en zona oeste» | «Maquilladora para producciones en Buenos Aires» | **El choque más fuerte.** CABA, Jenny `[?]`; zona oeste, Ana |
| Maquillaje social y para eventos | «Maquillaje social en zona oeste» | «Maquillaje profesional en Buenos Aires» | Cada una en su zona |
| Cejas | Perfilado y laminado, en zona oeste | Un párrafo en Servicios | Ninguna compra anuncios |
| Novias, 15, pestañas, cursos, stands | Las ofrece | No las ofrece | Solo Ana |
| Con peinado, contenido para redes, producciones de afuera | No ofrece peinado | Si confirma que lo hace `[?]` | Solo Jenny |

**En los resultados sin anuncios no hace falta repartir:** una titula «zona oeste» y la otra «Buenos Aires» o «Palermo». El problema son los anuncios, donde cada una le subiría el precio a la otra.

**Antes de cualquier anuncio, las dos aceptan por escrito:**
1. Que saben que Tomás trabaja para las dos.
2. Qué zonas y qué servicios compra cada una, y que cada cuenta excluye los de la otra. Lo que no está en la tabla, como zona norte o sur, se acuerda antes de comprarlo.
3. Cuentas, pagos y textos separados. Google sanciona [anunciar lo mismo desde varias cuentas para la misma búsqueda](https://support.google.com/adspolicy/answer/15936768).
4. Que ninguna ve las consultas, los presupuestos ni los resultados de la otra.
5. Qué se hace con un pedido que le corresponde a la otra: si se lo pasan o no.
6. Cuándo se revisa: a los seis meses, o si una cambia de zona o de servicio.

Es una propuesta y no un derecho de ninguna: Ana ofrece producciones de verdad. **Si una no acepta, la búsqueda en disputa no la compra nadie.**

## Lo que discuto

1. **Nadie le pregunta a Jenny qué trabajos toma.** Los textos dicen «eventos, sesiones de fotos, grabaciones» y «creadoras de contenido», y `para-jenny.md` no lo pregunta. Sumaría esa línea antes de mandarlo.
2. **Salir sin base tiene un costo.** No hay registro, y los 60 días previos a los anuncios no empiezan. Lo acepto para lanzar, no para quedarse ahí.
3. **Las producciones no se ganan en buscadores.** El pedido junta SEO y publicidad como motor de las dos ventas. Para colaboraciones pondría la mayor parte de las horas de Jenny en la sección 9. Es criterio mío, no hay encuesta local que lo pruebe: se mide contando de dónde llega cada pedido.
4. **Cejas no es una puerta de entrada por Google.** Compiten cadenas con varios locales, una en Las Cañitas, y plataformas de turnos. Se muestran en las fotos; no pondría ahí tiempo ni anuncios.
5. **«Seguidoras para Instagram» no puede ser un resultado del sitio.** El camino es al revés: de Instagram al trabajo. El enlace a la red va después de consultar.
6. **A favor de titular sin nombres, con su costo a la vista:** renunciamos a las búsquedas que más probablemente existan, las de las creadoras. Lo sostengo igual: no hay permiso, traen admiradoras y no clientas, y en los anuncios arriesgan la cuenta.
