# Informe de partida del equipo

Rediseño de la web de **Jenny Rojas**, makeup, hair & brow artist de Buenos Aires.
Pedido de Tomás del 27/12/2026. Este documento es la referencia común: si algo contradice a otro informe, vale esto hasta que la coordinación lo cambie.

## 1. Qué construimos

Un sitio de primer nivel que posicione a Jenny ante dos públicos y le traiga trabajo:

- **Clientas particulares:** maquillaje, peinado, cejas, eventos. Quieren ver si les gusta el estilo y consultar en un minuto por WhatsApp.
- **Contrataciones profesionales:** marcas, fotógrafos, productoras, agencias, creadoras de contenido, organizadores de eventos. Quieren ver nivel, variedad, créditos y mandar un pedido con fecha y lugar.

El **portfolio es el elemento más importante**. El resultado que se busca son consultas concretas y colaboraciones, además de seguidoras para Instagram.

## 2. Reglas que no se negocian

1. **No se inventa nada**: ni clientas, ni marcas, ni años de experiencia, ni premios, ni precios, ni políticas (seña, prueba, anticipación), ni reseñas. Lo que falta se omite del sitio y se anota como pendiente de Jenny.
2. **No se atribuye a Jenny trabajo ajeno.** Si el peinado o la foto son de otra persona, se dice; si no se sabe, no se afirma.
3. **Ninguna persona se identifica por su cara.** Los nombres salen solo de créditos escritos, y todos están sin verificar (ver punto 4).
4. **La piel no se toca**: ni filtros por CSS, ni grano, ni viñetas, ni retoque, ni ampliación con IA sobre las fotos. Recortar sí.
5. **Ninguna imagen generada o de banco se presenta como trabajo de Jenny.** En el sitio no van imágenes de personas generadas.
6. **No se copia a Makeup by Ana** ni en textos ni en estética. Tampoco el diseño literal de ningún portfolio ajeno.
7. **Nada visible depende de JavaScript para aparecer.** Con JavaScript apagado se ven el titular, las fotos y el contacto.
8. **Sin secretos en el código ni en el navegador.** Los documentos no reproducen contraseñas.
9. Español rioplatense, de «vos», directo y cálido. Sin superlativos, sin frases de folleto («tu mejor versión», «realzamos tu belleza», «resultados memorables»).
10. Nadie toca `main`, no activa publicidad y no genera gastos.

## 3. Qué sabemos de Jenny

| Dato | Valor | Estado |
|---|---|---|
| Nombre y oficio | Jenny Rojas, makeup, hair & brow artist | ✅ Coincide con su perfil de Instagram en el buscador |
| Instagram | [@jennyrojas.makeup](https://www.instagram.com/jennyrojas.makeup/) | ✅ Activo. Según el buscador: Buenos Aires, unas 44 publicaciones y unos 4.100 seguidores (sin fecha de esa lectura) |
| Zona | «Las Cañitas · Palermo, CABA» | 🟡 Solo lo dice la web actual |
| Email | el que figura en `src/lib/content.ts` | 🟡 Sin confirmar |
| WhatsApp | La web actual tiene un número de relleno | 🔴 Falta el real |
| TikTok | Vacío | 🔴 Falta saber si existe |
| Estilo | Piel *dewy*, glow, piel real, cejas prolijas | 🟡 Lo dice la web y se ve en las fotos |
| Servicios: makeup, hair, brows | En su biografía | ✅ Los tres oficios. 🟡 Detalle y modalidad |
| Eventos, producciones, contenido para redes | Los lista la web actual | 🟡 Sin confirmar |
| Novias, clases de automaquillaje, paquetes, prueba, seña, «2 a 6 meses de anticipación» | Vienen de una plantilla para una «Jennifer» ficticia (primer commit) | ⛔ No usar como hechos |
| Colaboraciones | Créditos con enlace de cuatro publicaciones (punto 4) | 🟡 A verificar en Instagram y con autorización |
| «Confían en mí», ocho nombres | Tomados de historias destacadas | ⛔ Sin constancia. No usar hasta confirmar |
| Testimonios | Cuatro comentarios de Instagram; uno es de una colega | ⛔ Un comentario público no es un testimonio autorizado |

Lo que no se sabe se escribe como `[A confirmar con Jenny: …]` en los documentos y **no aparece** en el sitio público.

## 4. Las fotos

Doce archivos distintos en [`contenido/fotos/originales/`](../../contenido/fotos/originales/). El respaldo con huellas y las rutas viejas está en [`contenido/fotos/respaldo.json`](../../contenido/fotos/respaldo.json). Todas tienen la marca de descarga de Instagram: **ninguna es el original de cámara**.

| Id | Archivo | Tamaño | Qué se ve | Qué decía la web | Observación |
|---|---|---|---|---|---|
| F01 | `f01-traje-blanco-ramo` | 1440×1791 | Mujer de traje blanco sin mangas con un ramo, ondas oscuras, pared de cemento, luz de día | Portada **y** retrato de «Jenny» | ⛔ No sabemos si es Jenny o una clienta. No presentarla como retrato |
| F02 | `f02-blazer-gris` | 1440×1920 | Sonrisa, blazer gris, top blanco, pelo largo oscuro, labio glossy, puerta con molduras | «Glam luminoso» | Muy buena, transmite cercanía |
| F03 | `f03-sombra-lila` | 2730×1820 | Estudio, fondo gris, sombra lila metalizada, abrigo negro, ondas negras. Horizontal | «Sofi Fernández» · pelo de @mauromaxdebrito | **La más editorial.** El primer plano de los ojos es excepcional. Falta el crédito de fotografía |
| F04 | `f04-piel-ventanal` | 3072×4096 | Luz natural, musculosa negra, pelo largo castaño, ventanal con jardín y agua | «Caro Calvagni», en la categoría Hair · pelo de @celerobledo.hs | ⚠️ La web la mostraba como trabajo de peinado de Jenny y el crédito dice que el pelo es de otra persona. La mejor resolución: permite recortes |
| F05 | `f05-noche-lentejuelas` | 1440×1920 | Noche, balcón de hierro, vestido negro de encaje y lentejuelas, guantes, ondas rubias | «China Dominicci» y también «flor-sosa» | Muy oscura. Atribución contradictoria |
| F06 | `f06-brushing-cobrizo` | 1080×1441 | Buzo marrón, brushing cobrizo, espejo iluminado, estudio | «Soft glam» y también «caro» | Misma sesión que F09 (misma ropa) |
| F07 | `f07-trench-espejo` | 1080×1440 | Trench beige, cola tirante, reflejo en espejo ovalado, balcón | «Nude glow» y también «caro» | Composición elegante con reflejo |
| F08 | `f08-encaje-negro` | 1440×1800 | Lencería negra, mirada ahumada | «Editorial glow» y también «caro» | ⛔ **No usar**: sin crédito ni autorización, y es la que más la necesita |
| F09 | `f09-pincel-labios` | 1440×1917, girada: rotar 90° a la derecha | Una mano con pincel pinta los labios; buzo marrón | «working-raw», sin uso | **La única que muestra a alguien maquillando.** Rotada queda horizontal. No sabemos de quién es la mano, aunque lo razonable es que sea de Jenny |
| F10 | `f10-labial-espejo` | 1440×1920 | Primer plano: delineado, cejas marcadas, lápiz de labios, paleta con espejo rosado | «Cami Mayan», Brows | Excelente para mostrar cejas y piel. Se ve una marca de cosmética en el estuche: no es una colaboración |
| F11 | `f11-sastre-balcon` | 946×1261 | Saco a rayas, cola baja, balcón, luz de día | Fue portada diez minutos; se pisó en el commit siguiente | Recuperada del historial. Resolución justa |
| F12 | `f12-recorte-traje-blanco` | 640×640 | Recorte cuadrado de F01 | Sin uso | Solo respaldo |

**Créditos con enlace** (sin verificar: Instagram está bloqueado desde esta sesión). La fecha sale del identificador de cada publicación:

| Publicación | Fecha real | Decía la web |
|---|---|---|
| [F04 · Caro Calvagni](https://www.instagram.com/jennyrojas.makeup/p/DY3Ob8GDvbW/) | 27/05/2026 | 2025 |
| [F03 · Sofi Fernández](https://www.instagram.com/sofifernandez/p/DZ8WoezCRbu/) | 23/06/2026 | 2025 |
| [F10 · Cami Mayan](https://www.instagram.com/jennyrojas.makeup/p/DXSTujlltiP/) | 18/04/2026 | 2025 |
| [F05 · China Dominicci](https://www.instagram.com/chinadominicci/p/DXSuApNDldf/) | 18/04/2026 | 2025 |

**Estado de autorización de todas:** publicadas hoy en la web por decisión de Tomás; no hay constancia escrita de las personas ni de quienes fotografiaron. Para las propuestas (que no son públicas) se usan F01 a F07 y F09 a F11. En el sitio, cada foto lleva su estado y nada nuevo se publica sin confirmar.

**En el sitio los proyectos llevan un título descriptivo, no el nombre de la persona.** El nombre aparece como crédito solo cuando esté verificado y autorizado.

## 5. Cómo está el sitio actual

- Next.js 14.2.5 exportado como HTML estático a Netlify. Rutas: `/`, `/portfolio/`, `/admin/`. Todo lo demás vive detrás de `#hash`.
- **WhatsApp de relleno** en todos los botones. Es el único canal de contacto: hoy ninguna consulta llega.
- **Panel falso**: guarda en el navegador de quien edita y la contraseña viaja en el JavaScript público.
- Datos estructurados falsos: valoración 5,0 con 12 reseñas inexistentes, preguntas que no están en la página y responden cosas de la plantilla ficticia.
- Tres dominios distintos en el código. El canonical apunta a uno que no es el publicado.
- 11 fotos distintas guardadas 32 veces. La misma foto aparece como tres trabajos diferentes.
- Celular simulado: rendimiento 76, foto principal a los 7,0 s, 4,7 MB. Portfolio: 80, 5,5 s, 4,4 MB.
- Estética: fondo crema, Playfair Display, mayúsculas espaciadas de 9 a 11 px. Es el cliché del rubro y falla en contraste.
- Auditoría anterior del mismo commit, más larga: `/home/user/anamakeup/docs/investigacion/07-auditoria-jenny.md`.
- Compilación local lista en `/tmp/claude-0/s/582271660321/scratchpad/actual/sitio/out`; capturas en `…/actual/capturas/`.

## 6. Makeup by Ana, como experiencia

Dos copias **de solo lectura**. No se modifica, no se sube nada ahí.

- `/home/user/anamakeup` (`main`): cinco propuestas y showroom en Astro, investigación, debate, estrategia.
- `/home/user/anamakeup-def` (`desarrollo-definitivo`): el sitio definitivo en `web/`, Next.js 16 con PostgreSQL 16 y Drizzle: acceso con segundo factor, fotos, consultas, agenda, reservas, pruebas. Documentación en `docs/definitivo/`. El panel todavía no tiene pantallas.

Se puede reutilizar **código y método**. No se mezclan datos, credenciales, contenidos, textos ni identidad visual. Son dos profesionales distintas y dos proyectos independientes.

## 7. Las cuatro direcciones que pidió Tomás

- **A · Editorial Beauty.** Revista internacional de belleza: fotografías grandes, composición editorial, tipografía sofisticada.
- **B · Celebrity & Fashion Artist.** Portfolio orientado a producciones, moda y colaboraciones. Sin inventar famosas ni marcas.
- **C · Personal Brand Signature.** Jenny, su filosofía, su preparación y su forma de trabajar.
- **D · Luxury Beauty Experience.** Dirección de arte premium, claridad comercial y contacto optimizado.

Cada una con identidad visual **y estructura** propias, el mismo contenido real y páginas navegables: inicio, portfolio con categorías, página de proyecto, servicio, producciones, sobre Jenny, contacto. Se comparan en un showroom, en escritorio y celular.

## 8. Cómo trabajamos

- **Red limitada.** Desde la terminal y desde el lector web no abren ni Netlify, ni Instagram, ni la mayoría de los sitios. Funciona la búsqueda web (`WebSearch`), npm, PyPI, GitHub y Google Fonts por npm (`@fontsource/*`). Si algo no abre, no insistas ni uses espejos o visores de terceros: citá lo que da el buscador y marcalo.
- **Cada afirmación con su respaldo:** archivo y línea, medición o enlace. Lo que no se pudo verificar se dice.
- **Documentos cortos.** Máximo 220 líneas, resumen de diez líneas arriba, tablas para comparar. Se escribe para que alguien decida, no para demostrar trabajo.
- **Nadie hace commits**: los integra la coordinación. Cada agente escribe solo en sus archivos.
- Archivos temporales en `/tmp/claude-0/s/582271660321/scratchpad/<tu-rol>/`, nunca en el repositorio.
- No se cierra ningún proceso que no hayas abierto vos.
- **Se espera desacuerdo.** Cada informe termina con «Lo que discuto»: qué del pedido, del brief o de otra especialidad te parece un error y qué harías en su lugar. Coincidir en todo es una señal de que falta trabajo.
