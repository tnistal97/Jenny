# SEO y posicionamiento comercial de Jenny Rojas

Especialista en SEO y posicionamiento comercial · 27/12/2026 · No se activó publicidad, no se creó ninguna cuenta y no se gastó nada.

**Cómo leerlo.** `[?]` espera confirmación de Jenny. `DOMINIO` es la dirección definitiva. Las páginas enlazadas no abren desde esta sesión: cito lo que resume el buscador, que trabaja desde EE. UU. No hay posiciones ni volúmenes de búsqueda porque no los pude medir.

## En diez líneas

1. **Corregir ya, sin esperar el rediseño:** el sitio publicado declara una valoración 5,0 de 12 reseñas que no existen y le dice a Google que el original es otro dominio.
2. **El portfolio es casi invisible para Google:** el HTML de `/portfolio/` trae cinco portadas de categoría y ningún trabajo. Cada proyecto pasa a tener su dirección.
3. **Ocho páginas al lanzar y una por proyecto.** Peinado y Cejas, cuando haya fotos suyas. Eventos, novias, clases e inglés, cuando Jenny confirme.
4. **Zona:** «Buenos Aires» hasta que confirme. Después, «Palermo» en los títulos y «Las Cañitas» en el texto.
5. **El crédito es parte del producto:** va a la vista, dentro del archivo de la foto y en los datos para buscadores.
6. **Sin dirección propia publicada no es un «negocio local»:** se la describe como una persona que presta servicios.
7. **Instagram se conecta hoy a Search Console:** no cuesta nada y los datos empiezan a contar el día que se verifica.
8. **Dominio:** `jennyrojas.com.ar`, a nombre de Jenny, antes de salir a buscar colaboraciones. No pude comprobar si está libre.
9. **Un clic de WhatsApp no es una consulta.** Se cuentan cuatro escalones: toque, consulta recibida, presupuesto y trabajo. Al lanzar no hace falta Google Analytics.
10. **Google Ads, apagado.** A las producciones se llega por créditos y contactos: la sección 9 vale más que la 8.

## 1. Punto de partida

| # | Qué está mal hoy | Dónde | Riesgo | Corrección |
|---|---|---|---|---|
| 1 | Dirección canónica, mapa del sitio e imagen para compartir apuntan a `jennyrojas.com.ar`; `.env.example` dice `jennifermakeup.com.ar` | `content.ts:371`, `layout.tsx:25`, `sitemap.ts:4`, `.env.example:7` | Google puede no mostrar la dirección publicada, y quien registre ese dominio recibe la señal. Si no responde, el enlace se comparte sin foto | Una sola variable, con la dirección real |
| 2 | Valoración 5,0 con 12 reseñas; cuatro comentarios de Instagram como reseñas de cinco estrellas, uno de una colega | `SeoJsonLd.tsx:32-43` | Google [no muestra las reseñas que controla el propio negocio](https://developers.google.com/search/docs/appearance/structured-data/review-snippet) y desde julio prohíbe por escrito [las falsas](https://www.seroundtable.com/google-review-snippets-guidelines-update-41754.html). Puede ser [publicidad engañosa](https://abogados.com.ar/publicidad-prohibida-el-caso-de-la-publicidad-encubierta/30231): que lo vea un abogado | Borrar |
| 3 | Seis preguntas de la plantilla que no están en la página: seña, prueba, «2 a 6 meses» | `SeoJsonLd.tsx:50-58`, `content.ts:319-324` | Promesas falsas y [datos que la visitante no ve](https://developers.google.com/search/docs/appearance/structured-data/sd-policies). Ese resultado, además, [se retiró en mayo de 2026](https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957) | Borrar |
| 4 | Teléfono `+5491100000000`, TikTok vacío y un `BeautySalon` en «Capital Federal» | `SeoJsonLd.tsx:11-30` | Asocia a Jenny un contacto falso y un salón que no consta | Borrar hasta tener el dato |
| 5 | F01 se describe como «Jennifer, maquilladora profesional, trabajando con sus brochas» | `About.tsx:29` | Nombre ajeno y una escena que no está en la foto | Describir lo que se ve |
| 6 | Cada clic de WhatsApp está programado como conversión | `analytics.ts:23-31` | Con anuncios prendidos, Google aprendería a comprar clics. `[A confirmar con Tomás: ¿hay un identificador de Google cargado en Netlify?]` | Sección 7 |
| 7 | Los ocho trabajos viven detrás de un `#` y el mapa del sitio tiene una sola página | `PortfolioExperience.tsx:30-45`, `sitemap.ts:8` | Google, en general, [no indexa lo que va después del `#`](https://developers.google.com/search/docs/crawling-indexing/url-structure) | Una dirección por proyecto |
| 8 | La imagen para compartir dice 1200 × 630 y es de 1440 × 1920 y 483 KB | `layout.tsx:47` | Recorte imprevisible, o sin foto, en WhatsApp | Sección 3 |
| 9 | `/admin` está bloqueado en robots y lleva `noindex` | `robots.ts:11`, `admin/page.tsx:6` | [Se anulan entre sí](https://developers.google.com/search/docs/crawling-indexing/block-indexing), y robots publica dónde está el panel | Solo `noindex` |

**Propuesta: un parche de veracidad,** junto con el número real que pide [Conversión](conversion.md). Las filas 1 a 5 se corrigen en tres archivos (`content.ts`, `SeoJsonLd.tsx`, `About.tsx`) sin tocar el diseño, en un pull request que aprueba Tomás. En el mismo salen F08 y `/admin`, como pide [Panel](../investigacion/08-panel-y-seguridad.md).

## 2. Mapa de páginas y búsquedas

**La oportunidad.** Las búsquedas por servicio las ocupan plataformas y estudios. Las cuatro artistas individuales que vio [Competencia](../investigacion/02-competencia.md) aparecen con una sola dirección; Frúmboli, que está en Las Cañitas, tiene una página por servicio.

**Reglas.** Una página, una intención. Títulos y direcciones en castellano, porque así se titula quien aparece ([ejemplo](https://www.instagram.com/fida.makeup/): «Maquilladora Profesional en Buenos Aires»); «makeup, hair & brow artist» queda como firma. Las frases son hipótesis: se validan con el autocompletado de Google, el Planificador y Search Console. Los mínimos de la última columna son míos.

| Página | Quién busca y para qué | Frase principal | Secundarias a validar | Quién aparece hoy | Se indexa cuando |
|---|---|---|---|---|---|
| `/` | Ya oyó de Jenny, o busca una profesional | jenny rojas makeup | maquilladora en {zona}, makeup artist buenos aires | Su Instagram y otras Jenny Rojas | Haya un contacto real |
| `/servicios/` | Quiere saber qué hace Jenny | servicios jenny rojas | — | — | Al lanzar. Peinado y Cejas son un párrafo acá hasta tener página, como propone [UX](../investigacion/04-ux-ui.md) |
| `/maquillaje/` | Tiene una fecha | maquillaje profesional {zona} | maquillaje social, para fotos; a domicilio, solo si va | [Airbnb](https://es-l.airbnb.com/services/7265105), [AgendaPro](https://agendapro.com/mp/ar/maquillaje-buenos-aires), [Frúmboli](https://www.bettinafrumboli.com/servicios/maquillaje-y-peinado-para-sociales) | Seis fotos con permiso |
| `/peinado/` | Quiere pelo y maquillaje juntos | maquillaje y peinado {zona} | ondas, recogido, brushing, cola tirante | [Coni Suárez](https://www.conisuarez.com/servicios), AgendaPro | `[?]` Confirme que peina; cuatro peinados suyos |
| `/cejas/` | Quiere cuidar o diseñar sus cejas | diseño de cejas {zona} | perfilado, laminado, brow artist | [Niki Beauty Bar](https://nikibeautybar.com/perfilado-de-cejas/), con local en Cañitas; [Fresha](https://www.fresha.com/lp/en/tt/brow-lamination/in/ar-buenos-aires) | `[?]` Diga qué hace y dónde; cuatro primeros planos |
| `/producciones/` | Marca, fotógrafo, productora, agencia o creadora | maquilladora para producciones | para sesión de fotos, campaña, lookbook, contenido | Airbnb, Behance, [Frúmboli](https://www.bettinafrumboli.com/servicios/maquillaje-para-campanas-y-desfiles), [Sil De Marcos](https://www.sildemarcos.com/) | `[?]` Confirme que las toma; cuatro proyectos con créditos verificados |
| `/portfolio/` | Quiere ver si le gusta el estilo | portfolio jenny rojas | maquillaje de color, look de noche | — | Al lanzar |
| `/portfolio/{trabajo}/` | Llega por Google Imágenes o por un crédito | el maquillaje descripto | color, acabado, ocasión | — | Permiso, crédito de la foto y 60 palabras, con algo que solo sepa Jenny. Si falta, `noindex` |
| `/sobre-jenny/` | Quiere saber quién es | jenny rojas maquilladora | brow artist buenos aires | — | Jenny apruebe el texto |
| `/contacto/` y `/privacidad/` | Va a escribir | jenny rojas contacto | whatsapp, mail | — | Haya un contacto real |

**Condicionadas.** `/eventos/`, `/contenido-para-redes/`, `/novias/` y `/clases/` no se crean hasta que Jenny confirme el servicio y haya tres proyectos propios; mientras tanto, eventos es una sección de Maquillaje y contenido para redes, una de Producciones. Las categorías del portfolio tienen dirección con tres trabajos y se indexan con seis y texto propio; las preguntas frecuentes, con cinco respuestas de Jenny. `/en/` existe solo si Jenny trabaja en inglés: hoy a las productoras de afuera les responde [un servicio estadounidense](https://assignmentdesk.com/services/makeup-artists/buenos-aires-argentina-video-production-camera-crew). **Nunca una página por barrio:** Google las trata como [páginas puerta](https://developers.google.com/search/docs/essentials/spam-policies).

**Textos** (títulos hasta 60 caracteres y descripciones hasta 155, contados con un script). «Sin zona» es lo que se publica hoy; «con zona», si Jenny confirma Las Cañitas. **Si no confirma que peina,** «peinado» y «hair» se quitan de Inicio, Servicios, Sobre Jenny, Producciones y Contacto, y `/peinado/` no sale: las frases siguen completas. Sin número cargado, se quita «por WhatsApp». El H1 puede ser una línea chica y compartir encabezado con la frase de cada propuesta visual: alcanza con que se lea.

| Página | Título | Descripción | H1 |
|---|---|---|---|
| Inicio, sin zona | Jenny Rojas Makeup \| Maquilladora en Buenos Aires | Maquillaje, peinado y cejas en Buenos Aires. Mirá los trabajos de Jenny Rojas y consultale por WhatsApp para tu fecha o tu producción. | Jenny Rojas, makeup, hair & brow artist en Buenos Aires |
| Inicio, con zona | Jenny Rojas Makeup \| Maquilladora en Palermo, Buenos Aires | Maquillaje, peinado y cejas en Las Cañitas, Palermo. Mirá los trabajos de Jenny Rojas y consultale por WhatsApp para tu fecha o tu producción. | Jenny Rojas, makeup, hair & brow artist en Palermo |
| Servicios | Maquillaje, peinado y cejas: servicios \| Jenny Rojas | Qué hace Jenny Rojas en maquillaje, peinado y cejas, de qué depende el presupuesto y cómo consultarle. Buenos Aires. | Servicios de Jenny Rojas |
| Maquillaje, sin zona | Maquillaje profesional en Buenos Aires \| Jenny Rojas | Piel luminosa y cejas prolijas: así maquilla Jenny Rojas. Mirá trabajos reales y contale qué necesitás y para qué día. | Maquillaje en Buenos Aires |
| Maquillaje, con zona | Maquillaje profesional en Palermo, CABA \| Jenny Rojas | Piel luminosa y cejas prolijas: así maquilla Jenny Rojas, en Las Cañitas, Palermo. Mirá trabajos reales y contale para qué día lo necesitás. | Maquillaje en Palermo |
| Peinado, sin zona | Peinado y maquillaje en Buenos Aires \| Jenny Rojas | Peinado y maquillaje en una sola consulta. En cada foto figura quién hizo el pelo. Mirá los trabajos y contale a Jenny qué tenés en mente. | Peinado y maquillaje en Buenos Aires |
| Peinado, con zona | Peinado y maquillaje en Palermo, CABA \| Jenny Rojas | Peinado y maquillaje en Las Cañitas, Palermo, en una sola consulta. En cada foto figura quién hizo el pelo. Contale a Jenny qué tenés en mente. | Peinado y maquillaje en Palermo |
| Cejas, sin zona | Diseño de cejas en Buenos Aires \| Jenny Rojas | Jenny Rojas es brow artist: diseño y maquillaje de cejas en Buenos Aires. Mirá primeros planos reales y consultá qué les conviene a las tuyas. | Diseño de cejas en Buenos Aires |
| Cejas, con zona | Diseño de cejas en Palermo, CABA \| Jenny Rojas | Jenny Rojas es brow artist: diseño y maquillaje de cejas en Las Cañitas, Palermo. Mirá primeros planos reales y consultá por las tuyas. | Diseño de cejas en Palermo |
| Sobre Jenny, sin zona | Quién es Jenny Rojas, maquilladora en Buenos Aires | Jenny Rojas es makeup, hair & brow artist en Buenos Aires. Conocé su estilo, cómo trabaja y cómo sumarla a tu fecha o a tu producción. | Soy Jenny Rojas |
| Sobre Jenny, con zona | Quién es Jenny Rojas, maquilladora en Palermo, CABA | Jenny Rojas es makeup, hair & brow artist en Las Cañitas, Palermo. Conocé su estilo, cómo trabaja y cómo sumarla a tu fecha o a tu producción. | Soy Jenny Rojas |
| Producciones | Maquilladora para producciones en Buenos Aires \| Jenny Rojas | Makeup, hair y brows para fotografía, moda y contenido. Trabajos con créditos del equipo. Mandá fecha, locación y cantidad de personas y pedí presupuesto. | Maquillaje y peinado para producciones |
| Portfolio | Portfolio de maquillaje \| Jenny Rojas, Buenos Aires | Trabajos de Jenny Rojas: piel luminosa, sombras de color, looks de noche y cejas. Cada uno cuenta qué se hizo en los ojos, la piel y los labios. | Portfolio de Jenny Rojas |
| Proyecto (ejemplo) | Maquillaje con sombra lila metalizada \| Jenny Rojas | Sombra lila metalizada alrededor del ojo, delineado negro y labio con borde marrón. Un trabajo de Jenny Rojas, maquilladora de Buenos Aires. | «Lila metalizado» y, en el mismo encabezado, «Maquillaje con sombra lila metalizada» |
| Contacto | Contacto \| Jenny Rojas Makeup, Buenos Aires | Escribile a Jenny por WhatsApp para maquillaje, peinado o cejas. Si es una producción, mandá fecha, locación y cantidad de personas. | Consultas y producciones |
| Privacidad | Privacidad \| Jenny Rojas Makeup | Qué datos quedan guardados cuando escribís desde la web de Jenny Rojas, para qué se usan y cómo pedir que se borren. | Privacidad |
| Inglés | Hair & Makeup Artist in Buenos Aires \| Jenny Rojas | Jenny Rojas is a makeup, hair and brow artist in Buenos Aires for photo shoots, fashion and content. See credited work and send your dates. | Hair & makeup artist in Buenos Aires |

- **Por qué «Palermo» y no «Las Cañitas» en los títulos:** Palermo es el barrio oficial y ocupa [toda la Comuna 14](https://buenosaires.gob.ar/gcaba_historico/gobierno/gestion-comunal/comunas/comuna-14); Las Cañitas es [un nombre de uso, sin límite oficial](https://billiken.lat/interesante/sabias-que-hay-diecinueve-sub-barrios-no-oficiales-dentro-de-palermo-caba/). Es también la zona con más competencia, como marca Competencia: sirve para clientas. Producciones no cambia, porque un equipo se busca en la ciudad y no en un barrio.
- **El nombre no alcanza solo:** el buscador devuelve otras Jenny Rojas (una productora musical, creadoras, una ingeniera) y dos «Rojas Makeup» en Madrid ([María](https://www.bodas.net/belleza-novias/maria-rojas-makeup--e209368) y, según Competencia, Aida). El oficio y la ciudad lo acompañan siempre.
- **Los nueve proyectos** ya tienen título y descripción en `contenido/proyectos.json`, campo `seo`: los medí y todos entran. Valen esos. El título corto solo («Frente y perfil», «Raya diplomática») no le dice nada a quien llega por un enlace: por eso la frase descriptiva va en el mismo `<h1>`, a la vista.

## 3. SEO de imágenes y de proyectos

- **Una foto, un archivo, una dirección.** Hoy hay 11 fotos en 32 rutas, y 12 de esas rutas llevan el nombre de una persona.
- **Nombre del archivo.** Corrí el generador del repositorio (`scripts/fotos/variantes.mjs`) y salen `f03-completa-2730.390db6c8.webp`: no dicen nada. Pido el trabajo adelante: `sombra-lila-metalizada-jenny-rojas-f03-completa-2730.390db6c8.webp`. En F01 y F11, sin «jenny-rojas», porque ningún crédito dice que ese maquillaje sea suyo.
- **Crédito dentro del archivo.** De los 144 archivos que genera, **ninguno lleva crédito**: al convertir se pierde todo. Según [IPTC](https://iptc.org/standards/photo-metadata/quick-guide-to-iptc-photo-metadata-and-google-images/), Google Imágenes toma autor, crédito y derechos de los datos de la foto, no del código de la página; [Google](https://developers.google.com/search/docs/appearance/structured-data/image-license-metadata) documenta las dos vías. Van las dos. Se arregla con `withXmp()` cuando el fotógrafo esté confirmado: lo probé y viaja en JPG, WebP y AVIF por 0,6 KB más.
- **Texto alternativo.** Hay dos versiones de cada foto. Para la foto entera vale la de `proyectos.json`, que nombra el maquillaje («sombra lila metalizada, cejas peinadas hacia arriba…»); la de `catalogo.json`, que empieza por «Mujer…», queda para los recortes. Sin elogios, sin nombres y sin suponer la ocasión.
- **Formato.** WebP como imagen principal y AVIF como mejora. Google admite los dos, pero hay [un caso en su comunidad](https://support.google.com/webmasters/thread/412543124/avif-support-in-google-image-search?hl=en) de AVIF que nunca se indexaron.
- **Mapa de imágenes.** Solo `<image:loc>`, [lo único que Google sigue leyendo](https://developers.google.com/search/docs/crawling-indexing/sitemaps/image-sitemaps). En Next.js 16 es el campo `images` de `sitemap.ts`.
- **Imagen para compartir, una por proyecto.** JPG de 1200 × 630 con el recorte «compartir» del catálogo, cara entera, sin texto encima y menos de 300 KB ([Meta pide 600](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/), pero hay informes de cortes a los 300). F06, F07 y F11 no llegan a 1200 px de ancho: se exportan a su medida real, sin agrandar. Tampoco alcanzan lo que pide [Discover](https://developers.google.com/search/docs/appearance/google-discover): hay que conseguir los originales.
- **Qué le falta a cada proyecto.** Las descripciones del catálogo cuentan bien lo que se ve. Falta lo que solo sabe Jenny: qué se buscaba, dónde se usó y quiénes participaron. No importa que haya una sola foto; importa que la página diga algo que la foto no dice.
- **Fotos y entrenamiento de IA.** Bloquear `Google-Extended` en robots [no cambia la aparición en el buscador](https://developers.google.com/crawling/docs/google-extended). Lo bloquearía, porque son caras de otras personas. Decide Jenny.

## 4. Datos estructurados veraces

**Regla:** se declara solo lo que la página muestra. Un dato que falta no sale vacío: no sale. **Hay negocio local** (`BeautySalon`) solo si Jenny recibe en un lugar propio y publica la dirección, porque Google exige [`address`, la ubicación física](https://developers.google.com/search/docs/appearance/structured-data/local-business). Si va a domicilio o a locación, atiende en el espacio de otra persona o prefiere no publicar dónde, es una persona (`Person`) que presta servicios (`Service`).

Inicio, servicio, proyecto, Sobre Jenny y, solo si corresponde, estudio:

```json
{"@context":"https://schema.org","@graph":[
{"@type":"WebSite","@id":"https://DOMINIO/#sitio","url":"https://DOMINIO/","name":"Jenny Rojas Makeup","alternateName":"Jenny Rojas","inLanguage":"es-AR"},
{"@type":"Person","@id":"https://DOMINIO/#jenny","name":"Jenny Rojas","jobTitle":"Makeup, hair & brow artist","url":"https://DOMINIO/sobre-jenny/","knowsAbout":["Maquillaje","Peinado","Cejas"],"sameAs":["https://www.instagram.com/jennyrojas.makeup/"]}]}
```
```json
{"@context":"https://schema.org","@graph":[
{"@type":"Service","@id":"https://DOMINIO/maquillaje/#servicio","name":"Maquillaje profesional","serviceType":"Maquillaje","url":"https://DOMINIO/maquillaje/","provider":{"@type":"Person","@id":"https://DOMINIO/#jenny","name":"Jenny Rojas"}},
{"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Inicio","item":"https://DOMINIO/"},{"@type":"ListItem","position":2,"name":"Maquillaje","item":"https://DOMINIO/maquillaje/"}]}]}
```
```json
{"@context":"https://schema.org","@graph":[
{"@type":"CreativeWork","@id":"https://DOMINIO/portfolio/sombra-lila-metalizada/#trabajo","name":"Maquillaje con sombra lila metalizada","genre":"Maquillaje","creator":{"@type":"Person","@id":"https://DOMINIO/#jenny","name":"Jenny Rojas"},"contributor":{"@type":"Role","roleName":"Peinado","contributor":{"@type":"Person","name":"[verificado]"}},"image":{"@id":"https://DOMINIO/portfolio/sombra-lila-metalizada/#foto-1"}},
{"@type":"ImageObject","@id":"https://DOMINIO/portfolio/sombra-lila-metalizada/#foto-1","contentUrl":"https://DOMINIO/fotos/sombra-lila-metalizada-jenny-rojas-f03-completa-1600.webp","creator":{"@type":"Person","name":"[quien sacó la foto]"},"creditText":"Foto: [nombre]. Maquillaje: Jenny Rojas. Pelo: [nombre]","copyrightNotice":"© [titular de la foto]"}]}
```
```json
{"@context":"https://schema.org","@type":"ProfilePage","url":"https://DOMINIO/sobre-jenny/","inLanguage":"es-AR","mainEntity":{"@type":"Person","@id":"https://DOMINIO/#jenny","name":"Jenny Rojas","jobTitle":"Makeup, hair & brow artist","sameAs":["https://www.instagram.com/jennyrojas.makeup/"]}}
```
```json
{"@context":"https://schema.org","@type":"BeautySalon","@id":"https://DOMINIO/#estudio","name":"Jenny Rojas Makeup","url":"https://DOMINIO/","founder":{"@type":"Person","@id":"https://DOMINIO/#jenny","name":"Jenny Rojas"},"address":{"@type":"PostalAddress","streetAddress":"[calle y número]","addressLocality":"Buenos Aires","addressRegion":"Ciudad Autónoma de Buenos Aires","postalCode":"[código]","addressCountry":"AR"}}
```

- **El autor de la foto no es Jenny.** En `ImageObject`, `creator` es quien fotografió; Jenny es la autora del trabajo (`CreativeWork`). Sin fotógrafo confirmado, `ImageObject` no se emite.
- **Se agregan al confirmarse:** `image` de Jenny (hoy no hay retrato confirmado), `telephone` y `email`, `areaServed` en `Service`, `contributor` con permiso de quien se nombra, `offers` si Jenny publica precio.
- **Nunca:** `aggregateRating`, `review`, `FAQPage`, `priceRange`, premios, el nombre de quien posa, ni `license` o `acquireLicensePage`, que muestran un cartel invitando a terceros a pedir la foto. Para las respuestas con IA [no hace falta ningún marcado especial](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).
- Los cinco ejemplos se compilaron contra los tipos de schema.org. Con el sitio publicado falta pasarlos por la prueba de resultados enriquecidos.

## 5. SEO local

| Dónde atiende Jenny `[?]` | Perfil de Negocio de Google | Datos estructurados | En el sitio |
|---|---|---|---|
| Lugar propio, con cartel y horario | Dirección a la vista | `BeautySalon` | Dirección, horarios y cómo llegar |
| Su casa o un lugar sin cartel | [Dirección oculta](https://support.google.com/business/answer/9157481): Google pide [cartel permanente](https://support.google.com/business/answer/2853879) para mostrarla | `Person` y `Service` | «Las Cañitas, con turno. La dirección se pasa al confirmar» |
| A domicilio o en locación | Hasta 20 zonas por nombre de barrio o localidad, nunca un radio | `Person` y `Service` con `areaServed` | Zonas y traslado |
| Espacio de otra persona | Dirección oculta. Una oficina compartida [exige cartel y personal propios](https://support.google.com/business/answer/3038177) | `Person` y `Service` | No se nombra el lugar sin permiso |

- **Cómo se crea.** Con la cuenta de Google de Jenny y su nombre real, sin agregar oficio ni barrio. Categoría: la que ofrezca el editor al escribir «maquill»; no pude confirmar cómo figura en castellano. Enlace: `https://DOMINIO/?utm_source=google&utm_medium=organic&utm_campaign=perfil`. Se verifica [con un video](https://support.google.com/business/answer/14271705) de sus herramientas y la calle, sin caras ajenas. Sirve para clientas: una productora no contrata por el mapa.
- **Instagram también posiciona.** Campo Nombre: «Jenny Rojas · Maquilladora Buenos Aires». Cuenta profesional y pública, con la opción de aparecer en buscadores prendida: desde julio de 2025 [Google puede mostrar esas publicaciones](https://ppc.land/instagrams-google-indexing-creates-new-seo-opportunities-but-challenges/).

**Qué pedirle a Jenny:** (1) dónde atiende y si va a domicilio o a locación; (2) si se publica la dirección, si hay cartel, días y horarios; (3) hasta dónde va y si cobra traslado; (4) WhatsApp real y mail; (5) si firma «Jenny Rojas» o «Jenny Rojas Makeup»; (6) qué hace en cejas y si peina ella; (7) si ya tiene Perfil de Google, Facebook o TikTok; (8) si trabaja en inglés.

**Reseñas.** Se piden a todas las clientas, al día siguiente y una sola vez. [La política de Google](https://support.google.com/contributionpolicy/answer/7400114) prohíbe ofrecer algo a cambio, pedirles solo a las contentas y dictar qué escribir. A fotógrafos y productoras se les piden dos líneas por mail con nombre, rol y permiso: van al sitio como texto, sin estrellas ni marcado.
> Hola {nombre}, gracias por la confianza. Si tenés un minuto, podés contar tu experiencia en Google: {enlace}. Escribí lo que quieras, también si algo se puede mejorar. Jenny

## 6. Redirecciones y dominio

| Dirección actual | Va a | Cómo |
|---|---|---|
| `/` y `/portfolio/` | Quedan igual | Se conserva la barra final: la base nueva necesita `trailingSlash: true` en `next.config.ts` |
| `/portfolio/#proj-…` y `#cat-…` | Su proyecto, según la lista de abajo; las categorías, a `/portfolio/` | El `#` no llega al servidor: lo resuelve un script chico en `/portfolio/`. Sin JavaScript se ve el portfolio completo |
| `/#sobre-mi` y `/#servicios` | Mismas secciones en Inicio | Se conservan los `id` |
| 30 rutas de `/images/…jpg` | La foto nueva correspondiente (`respaldo.json` tiene la lista) | 301 |
| Las dos rutas de F08 y los `mk-*.svg` | Nada | 404, y pedido de baja en Search Console si aparecen |
| `/admin/` | `/panel/` | 301, como define Panel. Para Google alcanza con que `/panel/` lleve `noindex` |
| `portafoliojenny.netlify.app/*`, `http` y `www` | `https://DOMINIO/…`, misma página | 301 forzado en la configuración de Netlify, en un solo salto |

**Anclas viejas:** `pr-sofi` → `sombra-lila-metalizada` · `pr-cami` → `cejas-a-contrapelo` · `pr-caro` → `piel-junto-al-ventanal` · `pr-china` → `labio-cacao-y-lentejuelas` · `pr-glam-luminoso` → `labio-rosa-ladrillo` · `pr-soft-glam` → `labio-coral-a-pincel` · `pr-nude-glow` → `trench-frente-y-perfil` · `pr-editorial-glow` (F08) → `/portfolio/`.

Las redirecciones se mantienen [un año como mínimo](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes). **No se borra ni se renombra el sitio en Netlify:** el nombre podría quedar libre para otra persona. La vista previa del rediseño lleva `noindex` propio y contraseña, porque Netlify [no protege la última versión de cada rama](https://docs.netlify.com/deploy/deploy-types/branch-deploys/).

| Dominio | A favor | En contra |
|---|---|---|
| `portafoliojenny.netlify.app` | Funciona hoy y no cuesta | Dirección prestada: si cambia el alojamiento, se pierden los enlaces ganados |
| **`jennyrojas.com.ar`** (primera opción) | Nombre de artista, como usan Sil De Marcos o [Verónica Crespi](https://www.veronicacrespi.com/). Sirve para los tres oficios. Ya figura en el código | Nombre común |
| `jennyrojasmakeup.com.ar` (respaldo) | Calca el usuario de Instagram | Largo, y deja afuera pelo y cejas |
| `.ar` | Corto | [El triple](https://nic.ar/es/dominios/aranceles): $25.500 por año contra $8.500, según el buscador |

**Antes de comprar:** disponibilidad en nic.ar (bloqueado desde esta sesión: **no sé si está libre**); si lo tiene alguien, quién es, porque el código ya lo usa; si antes hubo otro sitio ahí. Lo registra Jenny con su CUIT o CUIL y clave fiscal, no Tomás ni quien programe.

## 7. Medición

**Lista cerrada.** Los nueve primeros ya están en la base nueva (`src/domain/estados.ts`, rama `base/sitio`); los tres últimos salen de los estados que marca Jenny. Panel calcula que unos 160 eventos por día agotan la base gratuita: ahí se guardan solo los de contacto, que son pocos, y los de uso esperan a un servidor propio. Los registros de Netlify no los reemplazan: [el plan gratis los guarda un día](https://www.netlify.com/pricing/).

| Evento | Se dispara cuando | Qué es | Nombre en Google |
|---|---|---|---|
| `proyecto_visto`, `visor_abierto`, `compartir`, `instagram_click`, `tiktok_click` | Abre un proyecto, amplía una foto, comparte o sale hacia una red | Uso, solo con servidor propio. Salir a una red no es un logro | No se envían |
| `formulario_inicio` | Completa el primer campo | Uso, solo con servidor propio | No se envía |
| `whatsapp_click`, `email_click` | Toca el botón, o el formulario de clienta le abre el chat. No sabemos si escribió | **Señal, no conversión** | Mismo nombre, como secundaria |
| `consulta_enviada` | El servidor guardó un pedido con una forma de contacto y no lo marcó como sospechoso | **Conversión** en producciones | `generate_lead` |
| `mensaje_recibido` (nuevo) | Jenny pasa la consulta a «En conversación»: el WhatsApp llegó (Conversión pide guardar la fecha, `received_at`) | **Conversión** en clientas | Se importa a Ads |
| `consulta_calificada` (nuevo) | La pasa a «Presupuestada» | Reemplaza a las dos anteriores cuando haya volumen | `qualify_lead` |
| `trabajo_confirmado` (nuevo) | La pasa a «Confirmada» | Resultado | `close_convert_lead` |

- **Parámetros:** página, canal, campaña y código. Nada más: la página ya dice el servicio, el proyecto y el público. Nunca nombre, teléfono, mail, fecha, lugar ni texto libre.
- **Del anuncio a la consulta.** La campaña queda 90 días en una cookie propia y se guarda con la consulta (`src/lib/atribucion.ts`). Quien toca WhatsApp sin formulario manda la página y un código de seis caracteres, «(web: cejas · K7QF2M)», acordado con Conversión. **Falta un eslabón:** que `site_events` guarde ese código, para que el panel encuentre la campaña cuando Jenny carga la consulta.
- **Enlaces de campaña,** probados con `atribucion.ts`: `utm_source=instagram&utm_medium=social&utm_campaign=bio` (o `historia`, con `utm_content={trabajo}`) y `utm_source=recomendacion&utm_medium=mensaje&utm_campaign=primer-contacto`.
- **Trampa de GA4.** La medición mejorada registra [la dirección completa de cada enlace de salida](https://support.google.com/analytics/answer/9216061), y la de WhatsApp lleva el mensaje armado, con el nombre y la fecha que escribió la clienta. Se apagan «clics salientes» e «interacciones con formularios», y se agrega `text` a [los parámetros ocultos](https://support.google.com/analytics/answer/13544947).
- **Consentimiento.** La Ley 25.326 sigue vigente y ninguna reforma se aprobó, según [dos](https://sekit.ai/es/ley-25326) [guías](https://www.dclatamgrc.com/ar/ley-25326); no encontré una norma argentina específica sobre cookies. La política europea de Google [alcanza a quien visita desde allá](https://www.google.com/about/company/user-consent-policy-help.html). Cuando entre Google: todo denegado para Europa, Reino Unido, Suiza y navegadores que piden no ser rastreados; en Argentina se permite medir; publicidad personalizada, nunca. Todo, también la cookie propia, se informa en Privacidad. Desde junio de 2026 [`ad_storage` decide solo](https://support.google.com/analytics/answer/17016975) qué dato de GA4 llega a Ads.

**Orden para activarlo:** (1) hoy, Instagram como [propiedad de Search Console](https://support.google.com/webmasters/answer/17148418), desde el usuario de Jenny: [no recupera datos anteriores](https://developers.google.com/search/blog/2026/12/search-console-api-ai-platforms); (2) el sitio actual, como «prefijo de URL»; (3) con el dominio, propiedad por DNS y mapa del sitio; (4) al lanzar, solo la medición propia; (5) GA4 cuando se evalúe Ads; (6) Ads, con aprobación escrita, e importación de los estados por [Data Manager](https://developers.google.com/ads/blog/posts/2026/05/changes-to-offline-click-conversion). Las cuentas son de Jenny; Tomás tiene acceso.

**Pedidos a la base nueva, juntos:** barra final; código en `site_events`; nombre del trabajo y créditos en cada archivo de foto, también en los que se suban por el panel; imagen para compartir sin agrandar; y claves de servicio `maquillaje`, `peinado` y `cejas`, que son la dirección de cada página.

## 8. Google Ads: diseñado y apagado

**Nada se prende sin** aprobación escrita de Tomás, WhatsApp real con respuesta en el día hábil, 60 días de consultas marcadas por Jenny y permiso documentado de quienes aparecen en la página de destino.

| Campaña y público | Palabras: [exacta], "frase" | Negativas propias | Destino | Además, se prende cuando |
|---|---|---|---|---|
| Marca | [jenny rojas makeup], [jenny rojas maquilladora] | — | `/` | Otro anunciante compre su nombre |
| Maquillaje, clientas | [maquilladora palermo], [maquilladora las cañitas], "maquillaje social palermo" | campaña, editorial, peinado | `/maquillaje/` | Zona, modalidad y un valor «desde» publicados |
| Maquillaje y peinado, clientas | [maquillaje y peinado palermo], "maquillaje y peinado para evento" | peluquería, corte, color, alisado | `/peinado/` | Haya cuatro peinados propios |
| Cejas, clientas | [diseño de cejas palermo], "perfilado de cejas palermo" | henna, micropigmentación | `/cejas/` | Lugar fijo, turnos y tratamientos definidos. Si no, nunca |
| Producciones, equipos | [maquilladora para producciones], "maquilladora para sesión de fotos", "maquilladora para campaña" | evento, fiesta, cumpleaños | `/producciones/` | Cuatro proyectos con créditos verificados |
| Producciones, exterior | [hair and makeup artist buenos aires], "makeup artist buenos aires" | bridal, wedding, course | `/en/` | Jenny trabaje en inglés |

- **Negativas de toda la cuenta:** «busco trabajo», empleo, sueldo, curso, carrera, escuela, cómo, tutorial, ideas, comprar, venta, «set de maquillaje», paleta, uñas, microblading, infantil, caracterización; novia, casamiento, 15 y quinceañera hasta que Jenny confirme; y nombres de famosas («maquilladora de…»).
- **Configuración:** solo Búsqueda; ubicación por [presencia](https://support.google.com/google-ads/answer/1722038), que no es lo que viene marcado; sin socios ni Display. AI Max, concordancia amplia y textos automáticos, apagados: desde septiembre de 2026 [los dos últimos pasan solos a AI Max](https://seroundtable.com/google-ads-migrate-ai-max-sep1-41829.html).
- **Ninguna creadora ni famosa en los anuncios,** ni por nombre ni por foto. Google [suspende la cuenta sin aviso](https://support.google.com/adspolicy/answer/15938071) a quien sugiere un vínculo con una figura pública sin permiso probado. La base ya guarda ese permiso aparte (`adsAllowed`).
- **Anuncio, clientas.** Títulos: Maquilladora en Palermo · Maquillaje en Las Cañitas · Jenny Rojas Makeup · Piel luminosa, cejas prolijas · Mirá trabajos reales · Consultá tu fecha. Descripciones: «Mirá los trabajos de Jenny Rojas y contale qué necesitás, para qué día y en qué zona.» · «Piel luminosa y cejas prolijas. Consultá disponibilidad para tu fecha.»
- **Anuncio, producciones.** Títulos: Maquilladora para producciones · Makeup artist en Buenos Aires · Fotografía, moda y contenido · Portfolio con créditos · Mandá fecha y locación · Pedí presupuesto. Descripciones: «Mandá fecha, locación y cantidad de personas y recibí un presupuesto para tu producción.» · «Portfolio con los créditos de cada equipo. Fotografía, moda y contenido en Buenos Aires.»
- **Presupuesto, solo el método.** Tope por clic = ganancia por trabajo × parte que Jenny acepta invertir × (consultas ÷ clics) × (trabajos ÷ consultas). La ganancia la da ella y las dos tasas salen del registro propio, no de promedios. El [Planificador](https://support.google.com/google-ads/answer/7337243) da el rango de puja: si el valor bajo, con impuestos, supera el tope, esa campaña no se prende. Primera prueba: una sola campaña y el costo de 100 clics.

## 9. Otras vías para conseguir colaboraciones

| Vía | Dónde empezar | Qué ofrecer |
|---|---|---|
| Quienes ya trabajaron con ella | Las cuatro publicaciones con crédito del informe de partida y, si Jenny confirma que es ella, las notas de Gente de 2023 que encontró Competencia | El proyecto con crédito completo y enlace a su perfil |
| Fotógrafos | Los que acreditan a peinadores con quienes ya coincidió; unos 50 de e-commerce en [Tiendanube](https://www.tiendanube.com/especialistas/servicios/fotografia) | Una prueba de belleza, con el uso de las fotos por escrito |
| Marcas de indumentaria y productoras de moda | Las que publican lookbook y nombran al equipo | Tres trabajos parecidos y disponibilidad para la próxima temporada |
| Agencias de modelos | [MM Model Management](https://caras.perfil.com/noticias/empresas-y-protagonistas/nace-mm-model-management-agency.phtml), nueva en 2026 según Caras; [Multitalent](https://fashionmodeldirectory.com/agencies/multitalent-agency) y otras del directorio, a verificar | Maquillaje para books y fotos de presentación |
| Agencias de creadoras | [Bogie World](https://mercado.com.ar/marketing/bogie-world-se-presenta-como-la-nueva-agencia-argentina-especializada-en-influencers-y-creadores-de-contenido), [Be Influencers](https://www.cancilleria.gob.ar/en/argentina-creativa-directories/marketing-advertising-communication/be-influencers) | Maquillaje para grabaciones y lanzamientos |
| Publicidad filmada | Productoras. Hay [escala sindical](https://www.sicacine.org.ar/docs/Escala%20Salarial%20Publicidad%20Octubre%202026.pdf): según el buscador, en octubre y noviembre de 2026 eran $273.789 brutos por 8 horas de maquillaje y $414.692 con peinado. Sirve de piso para presupuestar; hay que ver la vigente | Portfolio de cámara |
| Directorio de la Ciudad | [Guía de profesionales de la Buenos Aires Film Commission](https://bafc.buenosaires.gob.ar/); confirmar que siga abierta | Ficha con enlace a `/producciones/` |
| Bancos de créditos | [Behance](https://help.behance.net/hc/en-us/articles/204483494-Guide-Co-owning-And-Crediting), que acredita al equipo; [Kavyar](https://kavyar.com/edith-magazine/submissions/instagram-feature), para mandar editoriales a revistas; [models.com](https://help.models.com/article/13/how-does-the-database-work) más adelante, porque pide trayectoria | Tres proyectos con créditos verificados |

**De Instagram al portfolio,** siempre con enlace al proyecto y no a Inicio: carrusel «quiénes hicimos esta foto»; primer plano de ojos o cejas con la explicación; la preparación de la piel, con sus manos en cuadro; «armo equipo para…», con fecha.

**Primer contacto.** Escribe Jenny. Un mensaje, un recordatorio a los diez días y se deja ahí.
> - **A quien ya trabajó con ella.** Hola {nombre}, soy Jenny. Trabajamos en {trabajo} y estoy armando mi web: quiero mostrarlo con el crédito de todo el equipo. ¿Me confirmás cómo querés figurar y si te parece bien que lo publique? Cuando salga te paso el enlace.
> - **A un fotógrafo.** Hola {nombre}, soy Jenny Rojas, makeup, hair & brow artist de Buenos Aires. Vi {trabajo} y me gustó {algo concreto}. Quiero armar una prueba de belleza, primer plano y luz simple. Acá hay algo parecido mío: {enlace}. ¿Te interesa que busquemos fecha? Dejamos por escrito para qué usa las fotos cada uno.
> - **A una marca, productora o agencia.** Hola {nombre}, soy Jenny Rojas, maquillo para fotografía y contenido. Vi {campaña} y creo que puedo sumar. Tres trabajos parecidos: {enlaces}. Si están armando equipo, decime fechas y cantidad de personas y te paso presupuesto.

## 10. Primeros 90 días

| Cuándo | Qué | Quién | Funcionó si (metas propuestas, no pronósticos) |
|---|---|---|---|
| Semana 1 | Parche de veracidad, WhatsApp real, Instagram en Search Console, campo Nombre | Equipo; aprueba Tomás; Jenny | Un mensaje de prueba le llega; la prueba de Google no ve reseñas |
| Semana 1 | Las ocho preguntas de la sección 5 y el dominio | Jenny y Tomás | Ninguna queda en blanco; el dominio está a su nombre |
| Semanas 2 y 3 | Permisos y créditos de las cuatro publicaciones | Jenny | Cuatro respuestas por escrito, cargadas en el panel |
| Semana 4, si Tomás aprueba | Lanzamiento: redirecciones, mapa del sitio, propiedad por DNS | Equipo | Todas las rutas viejas responden en un salto; `/` y `/portfolio/` indexadas a los 15 días |
| Semana 5 | Perfil de Negocio y video | Jenny | Perfil verificado |
| Semanas 5 a 8 | Quince contactos y dos pruebas de fotos | Jenny | Cinco respuestas y una fecha. Con menos de tres, se cambia el mensaje, no la lista |
| Semanas 5 a 12 | Un proyecto por semana, con texto y pieza de Instagram | Jenny y equipo | Ocho proyectos indexables; llegan visitas desde Instagram |
| Semana 13 | Decidir Ads, `/en/`, `/eventos/` y cejas con lo registrado | Tomás y Jenny | Hay consultas, presupuestos y trabajos por canal, y una decisión escrita |

## Lo que discuto

1. **Con el brief, el triple oficio.** De las diez fotos usables, dos dicen que peinó otra persona y ninguna dice que peinó Jenny. Coincido con Competencia y Conversión, y voy más lejos: aunque confirme que peina, sin cuatro peinados suyos `/peinado/` queda con `noindex` y fuera del menú.
2. **Con Competencia, una página por trabajo.** Sí, todas; pero no todas en Google el primer día. Se abren al buscador de a una, con permiso, crédito y texto aprobado.
3. **Con Portfolio, las direcciones.** Tres de las nueve describen la ropa (`trench…`, `saco…`, `traje…`) y no el maquillaje. Cambiarlas hoy es gratis; publicadas, cada cambio es una redirección.
4. **Con Panel, los clics en la base.** Acepto no contar el uso en la base gratuita. Los toques de contacto sí: son pocos y, sin ellos, no se sabe qué trajo cada consulta ni se puede prender un anuncio para clientas.
5. **«Dewy» no va en títulos, direcciones ni botones.** Es jerga en inglés y envejece con la moda. «Piel luminosa» dice lo mismo y se entiende.
6. **Cejas no es una puerta de entrada por Google.** Compiten cadenas con varios locales, una en Las Cañitas, y plataformas de turnos. La página sostiene la marca; no pondría ahí ni tiempo ni anuncios.
7. **Las producciones no se ganan en buscadores.** El pedido junta SEO y publicidad como motor de las dos ventas. Para colaboraciones pondría la mayor parte de las horas de Jenny en la sección 9. Es criterio mío, no hay encuesta local que lo pruebe: se mide contando de dónde llega cada pedido.
8. **«Seguidoras para Instagram» no puede ser un resultado del sitio.** El camino es al revés: de Instagram al proyecto. El enlace a la red va después de consultar.
9. **A favor de titular sin nombres, con su costo a la vista:** renunciamos a las búsquedas que más probablemente existan, las de las creadoras. Lo sostengo igual: no hay permiso, traen admiradoras y no clientas, y en Ads arriesgan la cuenta.
10. **GA4 el primer día, no.** Pesa y obliga a decidir el consentimiento. Lo que importa en los primeros 90 días, cuántas consultas trae cada canal, ya lo dice el registro propio.
