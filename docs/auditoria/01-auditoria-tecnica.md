# 01 · Auditoría técnica del sitio actual

> **Informe de la primera ronda.** Se conserva como lo entregó cada especialista. Lo que cambió después está en [`docs/debate/02-decisiones.md`](../debate/02-decisiones.md).
>
> **Actualización, 27/12/2026 a las 21:37.** Con la red habilitada se comparó el sitio publicado: **es exactamente el commit `177a4a7`**, así que todo lo que sigue vale para lo que hoy está en línea. [Informe](produccion-vs-repositorio.md).

Especialista en auditoría técnica y arquitectura · 27/12/2026 · Commit auditado: `177a4a7` (`main`)

**Cómo leerlo.** *[Medido]*: lo corrí en esta sesión sobre la compilación local. Sin marca: leído en el archivo y la línea. `content.ts` es `src/lib/content.ts`. **(nuevo)**: no estaba en la auditoría anterior (`anamakeup/docs/investigacion/07-auditoria-jenny.md`), que verifiqué contra el código. Netlify está bloqueado: **nada de esto se comprobó en el sitio publicado**. La sección 2 dice cómo hacerlo.

## En diez líneas

1. El sitio compila y se ve bien, pero **no puede recibir una consulta**: todos los botones llevan a un WhatsApp de relleno.
2. Le declara a Google una valoración de 5,0 con 12 reseñas que no existen. Hay que sacarlo aunque no haya rediseño.
3. **Puede haber contenido que solo existe en un navegador.** El panel guarda ahí, y nadie revisó si alguien lo usó. Hay que exportarlo antes de publicar otra cosa.
4. Google no ve ningún trabajo: el portfolio vive detrás de un `#` y no tiene ni un enlace.
5. Con JavaScript apagado, Inicio queda vacío. En un celular con 4G, la foto principal tarda 7 segundos y baja 4,7 MB.
6. Next 14 ya no recibe parches y Node 20 venció en abril de 2026. En un sitio estático molesta poco; en uno con panel sería grave.
7. Se conservan las ideas y unas 150 líneas. Panel, imágenes, navegación y datos para buscadores se rehacen.
8. **Direcciones:** dos páginas quedan igual, 13 enlaces con `#` se traducen con un script chico, y 30 de 32 fotos tienen a dónde redirigir.
9. `scripts/comparar-produccion.mjs` está listo y probado. Falta acceso a Netlify para correrlo.
10. Las rutas `/images/…` no se pueden volver a usar: el navegador de quien ya entró las guarda un año.

## 1. Hallazgos por gravedad

### Críticos: pierden consultas, datos o confianza

| # | Hallazgo | Evidencia | Qué hacer |
|---|---|---|---|
| C1 | **Ninguna consulta llega.** Los 6 enlaces de WhatsApp de Inicio y el de cada trabajo van a un número inexistente. No hay formulario; queda el mail del pie | `content.ts:14`; 0 formularios *[Medido]* | Número real. Mientras no esté, sacar el botón: es mejor que uno roto |
| C2 | **Datos falsos para Google:** 5,0 con «12» reseñas calculadas, cuatro comentarios como reseñas de cinco estrellas, seis preguntas que no están en la página, teléfono falso | `SeoJsonLd.tsx:18,32-43,50-58` | Borrar el bloque entero |
| C3 | **El panel no publica nada** y dice lo contrario: «El sitio ya refleja el contenido nuevo». Guarda en el navegador de quien edita | `storage.ts:46-49`, `AdminPanel.tsx:49-53`. Con algo guardado, ese navegador ve otro titular y otro WhatsApp; el resto, no *[Medido]* | Reemplazar |
| C4 | **Contenido que puede perderse (nuevo).** Si Jenny o Tomás cargaron textos, fotos o el WhatsApp real, están solo ahí | `storage.ts:5`, `admin/ui.tsx:113-120` | Exportar antes de publicar: sección 5 |
| C5 | **La contraseña del panel es pública:** está en el código, el README, `.env.example` y el JavaScript que baja cualquiera | `Login.tsx:5`, `README.md:31`, `.env.example:4`; presente en el script de `/admin/` *[Medido]* | No reutilizarla. Cambiarla donde se use una parecida |
| C6 | **Personas nombradas y mostradas sin constancia:** ocho nombres en «Confían en mí» y F08, en lencería, dentro de Editorial | `ConfianEnMi.tsx:7-16`, `content.ts:192-203` | Sacar los nombres y F08 |

### Altos

| # | Hallazgo | Evidencia | Qué hacer |
|---|---|---|---|
| A1 | **El sitio le dice a Google que el original es `jennyrojas.com.ar`**, un dominio que nadie confirmó tener. Quien lo registre recibe la señal, y al compartir el enlace no aparece la foto | `content.ts:371`, `layout.tsx:25`, `SeoJsonLd.tsx:8`. Hay un tercer dominio en `.env.example:7` | Una sola variable con la dirección real |
| A2 | **Trabajos invisibles.** El HTML de `/portfolio/` tiene 0 enlaces a categorías o trabajos: son botones. Mismo título para los ocho | `PortfolioExperience.tsx:100-108,173-193,212`; *[Medido]* | Una dirección por trabajo |
| A3 | «Atrás» no vuelve a la categoría: salta a la página anterior al portfolio | `PortfolioExperience.tsx:57,62,68,73`; *[Medido]* | Direcciones reales |
| A4 | **Pegar otro enlace con la página abierta no hace nada (nuevo).** El `#` se lee una sola vez | `PortfolioExperience.tsx:30-45`; *[Medido]* | Ídem |
| A5 | **Sin JavaScript, Inicio queda vacío:** 49 elementos nacen invisibles | `Hero.tsx:22-74,103-106`, `Reveal.tsx:39`; opacidad 0 *[Medido]* | Nada visible depende de JavaScript |
| A6 | **Fotos sin achicar.** 13 imágenes y ninguna con tamaños alternativos; 3,5 MB de los 4,0 sobran | `next.config.mjs:6`; Lighthouse *[Medido]* | AVIF y WebP por ancho |
| A7 | **Un año de caché para archivos que cambian.** La portada se reemplazó a los nueve minutos, con el mismo nombre: quien haya entrado en el medio sigue viendo la anterior | `netlify.toml:19-22`, commits `0f62fdb` y `177a4a7` | Huella en el nombre. No reutilizar esas rutas |
| A8 | **Versiones vencidas (nuevo).** Next 14 [no tiene parches](https://nextjs.org/blog/december-2026-security-release) para las fallas de este año y Node 20 [terminó el 30/04/2026](https://nodejs.org/en/about/previous-releases). `npm audit`: 17 avisos, 2 críticos; 4 en producción, todos de `next` *[Medido]* | `package.json:17`, `netlify.toml:7` | Next 16.5.2 o posterior, Node 24 |
| A9 | **F04 figura como peinado de Jenny** y su propio crédito dice que peinó otra persona | `content.ts:118,122-134` | Corregir la categoría |
| A10 | La foto de «Sobre mí» se describe como «Jennifer… trabajando con sus brochas». Es una mujer de traje blanco con un ramo, y no sabemos si es Jenny | `About.tsx:29` | Describir lo que se ve |
| A11 | Cada toque de WhatsApp cuenta como conversión de Google Ads, sin límite por persona | `analytics.ts:23-31` | Contar consultas, no toques |

### Medios y bajos

| # | Hallazgo | Evidencia |
|---|---|---|
| M1 | Contraste 3,61:1 en casi todo el texto secundario; hay letra de 9, 10 y 11 px | `tailwind.config.ts:18`, `Logo.tsx:27`; Lighthouse *[Medido]* |
| M2 | El menú del celular no informa si está abierto, no mueve el foco ni cierra con Escape | `Header.tsx:76-136` |
| M3 | El visor de fotos no retiene el foco ni lo devuelve | `Lightbox.tsx:33-60` |
| M4 | Los botones dicen «Escribime» y se anuncian «Escribir por WhatsApp»: falla el control por voz | `WhatsAppButton.tsx:44` |
| M5 | Todas las fotos llevan tinte, grano y viñeta encima | `PhotoFrame.tsx:49-61` |
| M6 | El mensaje de cada trabajo saluda a «Jennifer» | `PortfolioExperience.tsx:157` |
| M7 | `robots.txt` bloquea `/admin` y la página lleva `noindex`: Google no puede leer la segunda orden. Además publica dónde está el panel | `robots.ts:11`, `admin/page.tsx:6` |
| M8 | **La página 404 está en inglés** y manda dos órdenes opuestas, `noindex` e `index, follow` (nuevo) | `out/404.html` *[Medido]*; falta `not-found.tsx` |
| M9 | Las cabeceras de seguridad de `netlify.toml` solo cubren archivos estáticos (nuevo): con un servidor detrás, las páginas las pierden | `netlify.toml:9-16`; [documentación](https://github.com/netlify/context-and-tools/blob/main/skills/netlify-config/SKILL.md) |
| B1 | 11 fotos guardadas 32 veces (17,0 MB por 5,4). De 71 imágenes, 46 no se usan | *[Medido]* |
| B2 | Diez componentes sin uso, entre ellos el formulario y la barra fija del celular | `AdsBlock`, `Bridal`, `Contact`, `Faq`, `Packages`, `Process`, `TrustBar`, `FloatingWhatsApp`, `MobileCtaBar`, `Container` |
| B3 | Sin pruebas ni integración continua. El README describe secciones que no están | raíz del repositorio |

**Rendimiento en celular simulado** (Lighthouse 13.9.1, *[Medido]* por la coordinación):

| Página | Rendimiento | Foto principal | Peso | Accesibilidad | SEO |
|---|---|---|---|---|---|
| Inicio | 76 | 7,0 s | 4,7 MB | 96 | 100 |
| Portfolio | 80 | 5,5 s | 4,4 MB | 94 | 100 |

## 2. Lo publicado contra el repositorio

**Ya se comparó y no hay diferencias:** mismos textos, enlaces, código, cabeceras y las 71 fotos e ilustraciones, por huella. No hay nada publicado que falte en el respaldo ([informe](produccion-vs-repositorio.md)). Se compiló el 25/06/2026 a las 00:31. La contraseña de ejemplo del panel está en un archivo público: al compilar estaba cargada `NEXT_PUBLIC_JENNIFER_ADMIN_PASS`, casi seguro en las variables de Netlify. Hay que borrarla de ahí.

Lo que se sabía al escribir este informe: `main` tiene tres commits, todos entre las 21:16 del 24/06/2026 y las 00:30 del 25/06/2026. El primero es una plantilla para una «Jennifer» ficticia, con «8 años de experiencia» y «300 novias». El repositorio es privado y no hay pull requests.

`scripts/comparar-produccion.mjs` compara títulos, descripciones, canonical, tarjetas para compartir, datos para Google, textos, enlaces, fotos por huella, cabeceras y código. Tres datos salen solos:

- **De cuándo es lo publicado:** el `sitemap.xml` lleva la hora de la compilación (`sitemap.ts:12`).
- **Si hay una foto que el repositorio no tiene:** la marca y, con `--guardar`, la rescata.
- **Si es el mismo código:** los nombres de los scripts cambian con la carpeta donde se compila, así que compara el contenido (nuevo, *[Medido]* con dos compilaciones).

```bash
git worktree add --detach ../jenny-publicado 177a4a7
cd ../jenny-publicado && grep ADMIN_PASS .env.example > .env.local
npm ci && npm run build && cd -
node scripts/comparar-produccion.mjs https://portafoliojenny.netlify.app ../jenny-publicado/out --guardar ../fotos-rescatadas
```

| Prueba *[Medido]* | Resultado |
|---|---|
| Contra el servidor local, misma compilación | Contenido, código y 71 imágenes iguales. Solo faltan las cabeceras, que ese servidor no manda |
| Contra una copia alterada: WhatsApp, título, dominio, foto cambiada, foto nueva, foto borrada, enlace y script | Encontró todas. No escribe la contraseña del panel aunque cambie |
| Otra compilación del mismo código, en otra carpeta y con otro dominio | «Mismo código»; solo marca el dominio |
| Sitio caído o bloqueado | Termina con código 2 y dice por qué |

## 3. Qué conservar, mejorar y reemplazar

| Decisión | Qué | Por qué |
|---|---|---|
| **Conservar** | Contenido con tipos (`types/content.ts`), enlaces de WhatsApp (`whatsapp.ts`), origen por botón (`analytics.ts:23`), mensaje que nombra el trabajo, epígrafe por foto y créditos del equipo | Son buenas ideas y pocas líneas. El origen por botón es la base de la medición |
| **Conservar** | No cargar medición si no está configurada; idioma `es-AR`; foco visible; no hay código de terceros | Ya cumple lo que pide el sitio nuevo |
| **Mejorar** | Barra fija del celular (escrita y nunca puesta), visor, menú, datos para compartir, `robots` y `sitemap` | La idea sirve; la ejecución no |
| **Reemplazar** | Panel, guardado en el navegador, fotos sin procesar, animación con JavaScript, portfolio con `#`, datos para Google, conversión por toque, tinte sobre las fotos | Cada uno falla por diseño, no por un detalle |
| **Borrar** | Componentes sin uso, 39 ilustraciones de relleno, `gen-placeholders.mjs`, paquetes de novia y clases, preguntas de la plantilla | Prometen cosas que Jenny no confirmó |

## 4. Inventario de direcciones públicas

La barra final se conserva (`trailingSlash: true`). Con el adaptador de Netlify, `/x` responde 308 a `/x/` *[Medido en su entorno local]*. Los nombres de trabajos son los de `contenido/proyectos.json`; **SEO (sección 3) usa otros ocho: hay que unificarlos antes de armar las redirecciones**.

### Páginas y archivos

| Dirección actual | Qué es | En el sitio nuevo |
|---|---|---|
| `/` | Inicio | Igual |
| `/portfolio/` y `/portfolio` | Portfolio | Igual |
| `/admin/` y `/admin` | Panel falso | 404. Coincido con SEO: nadie necesita ese camino y Jenny recibe el enlace del panel nuevo |
| `/robots.txt`, `/sitemap.xml`, `/favicon.svg` | Buscadores e ícono | Mismas rutas, contenido nuevo |
| `/404.html`, `/404/`, `/index.html`, `/index.txt`, `/portfolio/index.txt`, `/admin/index.txt` | Restos de la exportación | 404. `/index.html` → `/` |
| `/_next/static/…` | Scripts, estilos y letras | 404: cambian en cada compilación |

### Anclas de Inicio

| Ancla | Enlazada desde | En el sitio nuevo |
|---|---|---|
| `/#portfolio`, `/#sobre-mi`, `/#servicios` | Menú y pie | Conservar el `id` en la sección equivalente |
| `/#footer` («Contacto»), `/#instagram` | Menú y pie | Conservar `id="footer"` en el pie e `id="instagram"` en el enlace a la red |
| `/#inicio`, `/#manifiesto`, `/#confian`, `/#testimonios` | Nadie | Nada: abre Inicio desde arriba |
| `#contacto`, `#novias`, `#faq`, `#proceso`, `#reservar`, `#experiencias` | Componentes sin uso | Nunca existieron en el sitio *[Medido]* |

### Enlaces profundos del portfolio

Funcionan los 13 *[Medido]*. El `#` no llega al servidor, así que **ninguna redirección de Netlify los alcanza**: los resuelve este script en `/portfolio/`, probado en Chrome. Sin JavaScript se ve el portfolio completo.

```html
<script>(function(){var a={'proj-pr-sofi':'sombra-lila-metalizada'/* … */};
function ir(){var d=a[location.hash.slice(1)];if(d)location.replace('/portfolio/'+d+'/')}
ir();addEventListener('hashchange',ir)})()</script>
```

| Enlace actual | Foto | Va a `/portfolio/…/` |
|---|---|---|
| `#proj-pr-sofi` | F03 | `sombra-lila-metalizada` |
| `#proj-pr-cami` | F10 | `cejas-a-contrapelo` |
| `#proj-pr-caro` | F04 | `piel-junto-al-ventanal` |
| `#proj-pr-china` | F05 | `labio-cacao-y-lentejuelas` |
| `#proj-pr-glam-luminoso` | F02 | `labio-rosa-ladrillo` |
| `#proj-pr-soft-glam` | F06 | `labio-coral-a-pincel` |
| `#proj-pr-nude-glow` | F07 | `rubor-alto-y-linea-corta` |
| `#proj-pr-editorial-glow` | F08 | No se publica: queda en `/portfolio/` |
| `#cat-beauty`, `#cat-editorial`, `#cat-social`, `#cat-hair`, `#cat-brows` | — | Quedan en `/portfolio/` hasta que haya páginas de categoría |

**Un trabajo sin publicar no redirige.** El script se arma al compilar con los que estén publicados; el resto queda en `/portfolio/`.

### Imágenes: 71 archivos

| Foto | Rutas actuales, dentro de `/images/` | En el sitio nuevo |
|---|---|---|
| F01 y F12 | `hero/hero`, `about/jenny`, `about/_jenny_og` | 301 a la foto nueva |
| F02 | `portfolio/look-1` (la que se comparte), `portfolio/beauty/glam-luminoso`, `portfolio/caro-calvagni/caro-1`, `instagram/post-1` | 301 |
| F03 | `portfolio/look-2`, `portfolio/featured/sofi-fernandez`, `portfolio/caro-calvagni/caro-4`, `instagram/post-2` | 301 |
| F04 | `portfolio/look-3`, `portfolio/featured/caro-calvagni`, `portfolio/caro-calvagni/caro-6`, `instagram/post-3` | 301 |
| F05 | `portfolio/look-4`, `portfolio/featured/china-dominicci`, `portfolio/flor-sosa/flor-1`, `instagram/post-4` | 301 |
| F06 | `portfolio/look-5`, `portfolio/beauty/soft-glam`, `portfolio/caro-calvagni/caro-2`, `instagram/post-5` | 301 |
| F07 | `portfolio/look-6`, `portfolio/beauty/nude-glow`, `portfolio/caro-calvagni/caro-5`, `instagram/post-6` | 301 |
| F08 | `portfolio/editorial/editorial-glow`, `portfolio/caro-calvagni/caro-3` | **404, siempre** |
| F09 | `about/working-raw`, `portfolio/flor-sosa/flor-2` | 301 |
| F10 | `portfolio/featured/cami-mayan` | 301 |
| Relleno | 38 `mk-*.svg` y `og.svg` | 404 |

Todas terminan en `.jpg`. Las redirecciones se generan en `next.config.ts` desde `contenido/fotos/respaldo.json`, solo para fotos publicadas: probé una y responde 301 *[Medido]*. Doce de estas rutas llevan el nombre de una persona: las nuevas no.

## 5. Antes de publicar cualquier cosa

1. **Exportar lo que haya en el panel viejo.** En cada computadora y celular donde alguien lo usó: `/admin/` → «Exportar». Trae también las fotos subidas. Si el panel ya no está: abrir el sitio, consola del navegador y `copy(localStorage.getItem('jennifer:site-content:v1'))`. Sirve mientras la dirección sea la misma.
2. **Mirar el sitio en una ventana de incógnito.** La clave del guardado no cambió entre la plantilla y la versión de Jenny (`storage.ts:4-5`): quien guardó algo ese día puede seguir viendo textos de «Jennifer» que nadie más ve.
3. **Bajar el despliegue publicado** desde Netlify, en ZIP. El plan gratis [borra los viejos a los 30 días](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/).
4. **Correr el comparador** y guardar el informe.

## Lo que discuto

1. **Al brief, con el orden.** Pone el rediseño primero. Yo haría antes un arreglo chico sobre `main`: quitar el WhatsApp falso, los datos para Google, los ocho nombres y F08. Mientras tanto se siguen publicando datos falsos. Un solo despliegue, con aprobación de Tomás.
2. **A quien use Lighthouse como prueba de calidad.** Este sitio saca 100 en SEO con reseñas inventadas y 0 trabajos indexables. Para aprobar el nuevo pido otra lista: llega una consulta de prueba, se ve todo sin JavaScript y cada trabajo se comparte con su foto.
3. **Al pedido de «no perder URLs».** Las páginas y los 13 enlaces, sí. Las 30 redirecciones de fotos valen poco: el sitio tiene seis meses y le decía a Google que el original era otro dominio. Se hacen porque salen solas; no frenan el lanzamiento.
4. **A la auditoría anterior.** Decía que «Atrás» sale del sitio: depende de por dónde se entró. Y daba el historial por no evaluable; tiene tres commits, y ahí está el origen de las preguntas falsas.
5. **A «el panel es falso, se descarta».** Se descarta el panel, no lo que alguien pudo haber cargado. Es lo único de esta lista que no se recupera con código.
