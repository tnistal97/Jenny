# 01 · Crítica del auditor

27/12/2026 · Auditor crítico. Leí los informes, los datos, las láminas y la guía de construcción hasta el commit `7859d1c`, y la rama `base/sitio` con los archivos que todavía no tienen commit.

**Cómo leerlo.** Si hay archivo y línea, lo abrí. Si hay una medida, la tomé yo en Chromium; no hubo teléfonos reales. «Base» es `/home/user/jenny-base`, `content.ts` es `src/lib/content.ts` y `a:168` es la línea 168 de `docs/investigacion/direccion/a/lamina.html`. Las capturas quedaron en `/tmp/claude-0/s/582271660321/scratchpad/auditor/`. Cuando es opinión, lo digo.

## En diez líneas

1. **Nadie le preguntó nada a Jenny.** Los archivos de datos tienen 83 preguntas abiertas y ninguna respuesta. De 25 créditos, ninguno está verificado.
2. Mientras tanto, los textos hablan en su nombre, le inventan un método y prometen que cada trabajo está firmado.
3. **Si el sitio nuevo saliera hoy, publicaría nueve borradores.** De dos, nadie dice que los haya maquillado ella.
4. Hay archivos con su nombre sobre un peinado ajeno. Es el error de F04 otra vez.
5. **En tres de las cuatro portadas la modelo parece ser Jenny.** Es el error de F01 otra vez.
6. Hay ocho propuestas y no cuatro: las estructuras de UX no están en las láminas de Arte, y la guía manda seguir las dos.
7. A tiene la mejor portada y depende de una foto que hoy no se puede usar. Sin F03 no hay A.
8. El día del lanzamiento, un pedido de producción no tiene a dónde llegar.
9. **Ana y Jenny compiten,** parecen moverse en el mismo círculo y sus sitios ya comparten frases. Ningún informe lo dice.
10. Lo que más rinde esta semana es chico: arreglar lo publicado y mandarle cinco preguntas a Jenny (sección 7).

## 1. Lo que no puede salir así

1. **El lanzamiento publica borradores.** `src/content/semilla.ts:36` (base) carga los nueve trabajos sin mirar `estado` ni `respaldo`, y una prueba exige que sean nueve (`tests/unit/semilla.test.ts:15`). Entran F01 y F11, que ningún crédito le atribuye a Jenny. El comentario de la línea 5 dice que todas las fotos ya estaban publicadas. F11 no estaba (`fotografias.md:39`), aunque `catalogo.json:357` la marca «publicada-antes». Arquitectura propone salir justo así, sin base (`01-arquitectura-y-alojamiento.md:141`). *Arreglo:* entra solo lo que tenga estado «publicado», y F11 cambia de marca.
2. **Su nombre sobre trabajo ajeno.** `scripts/fotos/variantes.mjs:86` pone «jenny-rojas» en todos los archivos. Sale `piel-junto-al-ventanal-jenny-rojas-1-pelo-626….webp`, que es el peinado de otra persona, y salen todos los de F01 y F11. SEO había pedido que esas dos no lo llevaran (`seo-y-comercial.md:86`). El catálogo guarda «usar solo si…» en el campo `condicion`, que ningún programa lee. *Arreglo:* sin crédito no hay nombre, y un recorte con condición no se genera.
3. **La portada dice que la modelo es Jenny.** En A el nombre rodea la cara, en B la acompaña en letras gigantes y en C la firma. El sitio actual ya hizo eso con F01 (`About.tsx:29`). La persona acreditada en F03 se presenta como modelo y creadora (`instagram.md:25`), así que su público la va a reconocer. *Arreglo:* «Maquillaje de Jenny Rojas» pegado a la foto, y preguntarles a cinco personas quién es Jenny.
4. **Promete firmas que no tiene.** «Cada uno dice qué hizo Jenny y quién hizo el resto» (`textos.json:88`; parecido en 93, 98, 106 y 145). Hoy dos trabajos aclaran que el pelo es de otra persona y siete no dicen nada. La línea 93 suma «su historia corta», y hay cero relatos.
5. **Las láminas le atribuyen cosas nuevas.** En C, línea llena significa «lo hizo Jenny» (`03-direccion-de-arte.md:153`). Con línea llena une el brushing de F06 a su título (`c/lamina.html:174`), arriba de «Pelo: falta el crédito». A y B escriben «Makeup y cejas: Jenny Rojas» en F10 (`a:168`, `b:154`), y el crédito dice solo maquillaje (`content.ts:160`). C le agrega un método para medir cejas que nadie confirmó (`c:215`).
6. **La privacidad no dice la verdad.** `textos.json:134` dice que la consulta por WhatsApp queda «entre vos y Jenny». Según Conversión, el servidor guarda servicio, fecha, página, origen y código (`conversion.md:142`), y el código nuevo deja una cookie de 90 días (`src/lib/atribucion.ts:2`, base). Además, `src/server/consultas.ts:81` (base, sin commit) anota en cada envío que la persona aceptó la política, y ninguno de los dos formularios la menciona. *Arreglo:* contarlo completo, enlazarlo junto al botón y anotar solo lo que la persona vio.
7. **El pedido de producción no tiene destino.** Conversión lo guarda en el servidor, Arquitectura lanza sin base y ningún informe une las dos cosas. *Arreglo:* que ese primer día salga por mail, o Producciones espera.
8. **Dos juegos de cuatro propuestas.** Para UX, B es un tablero con tres pestañas, C recorre ojos, piel y labios, y D abre con dos puertas (`04-ux-ui.md:62-69`). Arte dibujó filas con palabras gigantes, fotos anotadas y franjas de luz. La guía pide leer las dos y no dice cuál manda (`kit-de-propuestas.md:9-10`). Lo que midió UX vale para sus bocetos: «B es la que mejor crece» no habla de la B que se va a construir.
9. **La primera pantalla falla en las cuatro.** A 390×664 ninguna lámina muestra el botón de consulta, y solo C dice oficio y ciudad completos. D no escribe «Buenos Aires» en toda la página. La guía ya exige contacto y trabajos (`kit-de-propuestas.md:59`), pero se olvidó de oficio y ciudad, y `mirar.mjs` tampoco los controla.
10. **Marcas y un nombre propio a la vista.** Contenido pidió recortar F02 y F10 (`fotografias.md:69,125`). A, C y D muestran F02 con el logo de la ropa y el collar con un nombre. A, B y C usan F10 con el estuche. En la portada de C, la frase en inglés del buzo queda justo arriba de «Jenny Rojas».
11. **D clasifica mal la luz.** F06 va como «luz de espejo» y Contenido anotó flash directo (`fotografias.md:94`). F01 va «al sol» y Portfolio anotó «sin sol directo en la cara» (`proyectos.json:75`). Ya está cargado así en `showroom/src/base/contenido.ts:57`.
12. **Recortes más grandes que la foto.** El catálogo tolera hasta 1,3 veces su límite. A 1440 px, la franja de F10 lo pasa 1,9 veces y la de F09, 1,8 (en A); el reflejo de F07, 2,1 (en B). Arte avisó solo del primero. Y la franja «Labios, con pincel» no muestra ni los labios ni el pincel.
13. **Tabletas.** B se desborda a lo ancho entre 761 y 834 px, y D entre 761 y 820. Arte probó 360, 1024 y 1920.

**Para quienes ya están construyendo** (vi empezar las carpetas mientras escribía): les tocan los puntos 3, 5, 8, 9, 10, 11 y 12.

**Lo que probé y está bien:** las fechas de las cuatro publicaciones, diez contrastes de Arte, el largo de los títulos y descripciones para Google, el alto de la galería de Portfolio (2.220 y 2.781 px, igual que su informe), las cuentas de créditos de Netlify y los 17 avisos de `npm audit`.

## 2. La agenda, punto por punto

La inclinación de la coordinación **está equivocada en 2, 3, 7 y 8**, y a medias en 1, 12 y 16. En 4, 5 y 15 está bien, pero sus propios archivos no la cumplen. En 6, 9, 11, 13 y 14 está bien con una corrección. En 10 no tomó posición.

- **1 · Franjas de ojos. Razón: Contenido.** F03 y F04 tienen píxeles, pero no con el recorte de la lámina: en un monitor de 1920 pasan su límite 1,4 y 1,6 veces. El límite va por escala y no por foto. La franja usa el ancho entero del archivo, o no va. El «ninguna» de Portfolio exagera. *Cambio de opinión si* llegan los originales.
- **2 · Filtros. No tiene razón nadie.** «Natural / Marcado» es una opinión, y Portfolio lo mostró con F01. Pero «Ojos, Piel, Labios» se cae con un solo no: de los siete publicables, sin F10 queda solo Labios; sin F03 y F04, también. Con siete trabajos no hace falta filtrar. Mi umbral es doce publicados y dos categorías de cuatro. *Cambio si* cinco personas encuentran algo antes con filtro que bajando.
- **3 · Peinado y Cejas. Razón: SEO y UX.** `textos.json:46,61` ya puso las dos en el menú. La página de Peinado tiene un solo bloque, y habla de los pelos que hizo otra persona. Además, la web actual dice dos veces que Jenny arma equipo con peinadores (`content.ts:45,97`), y ningún informe lo citó. Las dos van en la firma y en un párrafo de Servicios. *Cambio si* Jenny dice «peino yo» y manda tres fotos.
- **4 · Primera acción. Razón: Conversión y la coordinación.** Falta cumplirlo: A, B y C ponen WhatsApp como botón, y D pide una fecha antes de mostrar trabajos. *Cambio si* lo desmiente la prueba 3, que hoy no se puede medir (punto 9).
- **5 · Campos obligatorios. Razón: UX y la coordinación.** Falta cumplirlo: si nadie marca nada, `showroom/src/base/mensajes.ts:37` escribe «Te consulto por un maquillaje», y `Consulta.astro:6` perdió la opción «Todavía no sé». *Cambio si* a Jenny le llegan mensajes que no puede contestar.
- **6 · Mail a la vista. Razón: Competencia.** Pesa más de lo que dice la agenda: sin base, es el único destino escrito de una producción. *Cambio si* Jenny no lee el correo.
- **7 · Fotos sin constancia. La coordinación se equivoca en tres cosas.** Deciden quien aparece y quien sacó la foto, y la que responde es Jenny, no Tomás. La fecha no vence sola si no hay base. Y «ninguna es pública» no se sostiene: el showroom se publica (`showroom/astro.config.mjs:3`), Arte lo llama «showroom público» y la vista previa de Netlify no lleva contraseña en Gratis ni en Personal. Propongo lanzar con los trabajos que tengan los dos sí por escrito: el de la persona y el de quien fotografió, si no fue Jenny. La vía provisoria queda para lo que ya está en línea: 30 días, nunca en portada, nunca para F01, F09 ni F11. *Cambio si* lo avala por escrito quien asesore en lo legal.
- **8 · Calendario. Razón: Panel, UX y Conversión.** Un módulo apagado también se mantiene y se parcha. La línea «Tomo trabajos para marzo» ya es disponibilidad configurable. La agenda, encima, está empezada en la base antes de cerrar este punto. *Cambio si* Jenny dice que la actualizaría todas las semanas.
- **9 · Medir clics. Razón: Panel, con un costo que nadie declaró.** Sin contar visitas no hay «consultas recibidas cada 100 visitas»: se caen el indicador principal y la prueba 3 de Conversión (`conversion.md:216,222`). Hay que elegir un contador fuera de la base o dar de baja esa medida. *Cambio si* aparece un cupo que lo aguante.
- **10 · `/admin/`. 404, como dice Auditoría.** La agenda quedó vieja: SEO ahora pide 301 (`seo-y-comercial.md:154`). Redirigir le señala el panel a cualquiera. Antes hay que exportar lo que alguien haya guardado ahí. *Cambio si* Jenny tiene guardada esa dirección y no puede cambiarla.
- **11 · Plataforma. Netlify, una sola.** Sobra «portable sin reescribir»: la propia Arquitectura habla de una puerta de salida, «no la promesa» (línea 216 de su informe). *Cambio si* alguien ensaya la mudanza.
- **12 · «Dewy». Razón: SEO y Competencia, pero «piel real» tampoco sirve.** A ojo, al 100 % del original, la textura se ve en F10, algo en F03 y F04, y casi nada en las otras siete. Y la portada es «casi sin brillo» (`proyectos.json:159`) mientras Google lee «piel luminosa». Que cada texto describa su foto. *Cambio si* llegan originales con textura.
- **13 · Precio. Razón: Conversión, con un error.** «Con esos tres datos te pasa el valor» es un compromiso que Jenny no tomó. Sobre la [Resolución 4/2025](https://www.boletinoficial.gob.ar/detalleAviso/primera/319787/20250117): alcanza a quien ofrece servicios al consumidor final, y lo que muestra el buscador regula cómo se exhibe un precio. No encontré que obligue a una web sin precios. *Cambio si* un abogado lee el texto completo y dice otra cosa.
- **14 · Trabajos indexables. Razón: SEO, y la agenda le recortó la regla.** Eran sesenta palabras «con algo que solo sepa Jenny» (`seo-y-comercial.md:51`). Los nueve ya tienen entre 65 y 79 escritas por el equipo: así, el requisito no filtra nada. *Cambio si* el texto de Jenny resulta más corto y mejor.
- **15 · Primera persona. Razón: la coordinación, que no se hace caso.** `textos.json:111,113` y las cuatro láminas hablan como Jenny. *Cambio con* un audio de ella, transcripto.
- **16 · Arreglo urgente. Razón: los cuatro que lo piden.** La rama aparte no existe. Es lo único que puede traer una consulta esta semana: mientras falte el número, los botones abren su Instagram. Se prepara hoy y se le pregunta a Tomás en la primera línea del próximo mensaje. *Cambio si* lo publicado ya no es lo del repositorio: nadie pudo abrirlo.

**Faltan en la agenda:** (17) quién parece ser Jenny en la portada; (18) a dónde llega el pedido el día del lanzamiento; (19) qué portada va si no hay permiso, porque ningún archivo tiene una segunda opción; (20) si manda la estructura de UX o la lámina, letra por letra; (21) quién aplica los parches, con nombre y apellido; (22) qué se hace con que Ana y Jenny compitan.

## 3. Las cuatro direcciones, a prueba

| Medido sobre las láminas | A | B | C | D |
|---|---|---|---|---|
| Portada con otra foto en su lugar | No se lee el nombre | Funciona | Se pierde la idea | Funciona |
| Treinta trabajos en 1440×900 | 7,5 pantallas **de costado** | 20 hacia abajo | 13 | 23 |
| Treinta trabajos en 390×664 | 16,6 **de costado** | 29 | 24 | 26 |
| Oficio y ciudad completos en 390×664 | No | No | Sí | No |
| Se desborda en tableta | No | Sí | No | Sí |

Las cuatro portadas usan una foto sin permiso escrito: F03, F05, F09 y F04.

### A · La línea de cejas
- **Para elegirla.** F03 a sangre, con el papel del color de su fondo, es la imagen más fuerte de todo el material.
- **Para descartarla.** Es una portada, no un sistema. La idea se apoya en cejas, el oficio con cero trabajos acreditados; para esa página, SEO escribió «no pondría ahí ni tiempo ni anuncios».
- **Con treinta trabajos.** La fila se va de costado: ya con cinco, el quinto no se ve a 1440. Y un peinado de espaldas no tiene cejas: las fotos de pelo, que son las que más faltan, no entran en la regla.
- **Sin F03.** Probé F04 y F10: las letras caen sobre el pelo y la ventana. No queda propuesta.
- **Qué cambiar.** El nombre no puede abrazar la cara. La portada tiene que cortar más arriba, con el recorte `panoramica` del catálogo: hoy el escote ocupa unas 2,5 veces la superficie de la cara (cuenta aproximada, por color). Los arcos se leen como acento: «ĵenny roĵas», «brôws».
- **Se parece a la B de Ana** en celular: nombre serif enorme como cabezal de revista, retrato de estudio gris de frente y barra negra abajo (`anamakeup/docs/capturas/comparar/index--fold.webp`). Y no es «la única clara y fría»: su papel y el de D son casi el mismo gris azulado.

### B · El crédito es el titular
- **Para elegirla.** Es la portada que aguanta cualquier foto: cambié F05 por F02 y funciona igual o mejor.
- **Para descartarla.** Cumple su idea en la ficha y no en el resto. En el portfolio el titular es VENTANA, TRENCH o LÁPIZ, de 440 px de alto, y el crédito va abajo, en 17 px.
- **Con treinta trabajos.** Treinta sustantivos gigantes, uno por fila. Nadie compara dos maquillajes así.
- **Sin F05.** Gana: es la foto más oscura del material y la que menos deja ver el trabajo.
- **Qué cambiar.** Palabras que nombren maquillaje: de las nueve cargadas (`contenido.ts:52`), solo Lila, Coral y Rosa lo hacen. «BLANCO» y «RAYA» salen seguidas, y en Buenos Aires se leen como otra cosa. El acento de LÁPIZ cae en la fila anterior y parece una coma de TRENCH.
- **Cliché.** Rojo sobre negro en letra altísima: afiche de policial.

### C · El pincel firma
- **Para elegirla.** Su ficha es la mejor página de las cuatro láminas: dice qué mirar y separa lo que hizo Jenny de lo que hizo otra persona. Resuelve con diseño el error de F04.
- **Para descartarla.** La portada depende de una mano que no sabemos de quién es, en una de las dos fotos que Arte ve suavizadas por un filtro.
- **Con treinta trabajos.** Hasta 150 notas que Jenny tiene que aprobar, y fotos ubicadas a mano (`--desde:71;--sube:-20`).
- **Sin F09.** Se cae la firma, pero el portfolio y la ficha siguen en pie.
- **Qué cambiar.** La línea llena hacia el pelo de F06, las seis líneas sobre la cara de F03 y la mano ajena que asoma en el borde izquierdo. El mango real termina al lado del dije: lo que sigue está dibujado encima de la foto.
- **Se parece a la D de Ana** en la voz: primera persona y nombre en itálica grande. En tercera persona, el parecido desaparece.

### D · Luz en escalones
- **Para elegirla.** Acepta cualquier foto, le pide poco a Jenny y pone el contacto primero.
- **Para descartarla.** Su orden se apoya en un dato que está mal (sección 1, punto 11), y quien fotografía lo ve enseguida. De los siete trabajos publicables, cinco son flash: la dirección que «cambia de color» queda gris.
- **Con treinta trabajos.** Una foto por pantalla, y por lo menos la mitad del ancho para el color.
- **Sin F04.** Aguanta.
- **Qué cambiar.** Decir oficio y ciudad arriba. Títulos de maquillaje, en lugar de luz o ropa («Trench y cola tirante»). «¿Qué día es?» pregunta la fecha de hoy.
- **Cliché.** La barra de reservas de un hotel.

**Mi voto, que es opinión.** Hoy no elegiría A. Le pondría una condición: el sí escrito de la persona de F03 y de quien la fotografió, antes de construir el sitio definitivo. Si no llega, A queda afuera. Gane la que gane, la ficha de C merece estar en el sitio final.

## 4. Textos

Los números de la primera columna son líneas de `contenido/textos.json`. `home.ts` es `anamakeup/src/content/pages/home.ts`.

| Línea | Hoy | Qué falla | En su lugar |
|---|---|---|---|
| 69 y 71 | «La piel, piel. El color, a propósito.» | Es un eslogan y sale dos veces en Inicio. Viene de la guía interna de Competencia, que avisaba «no un eslogan» (`02-competencia.md:124`) y se apoya en una nota a otro maquillador (línea 126) | «Mirá los trabajos de cerca: ojos, piel y labios.» |
| 72 | «Después, un solo gesto que manda…» | Es una filosofía que Jenny no dijo. F10 la desmiente: tiene cinco gestos | Sacar el bloque hasta tener su respuesta |
| 23 | «Piel que de cerca se sigue viendo piel…» | El mismo eslogan, y las fotos no lo sostienen | «Maquillaje para un evento, una sesión de fotos o una grabación.» Los tres usos, a confirmar |
| 25 | «ahorra la mitad de la charla» | Parece que la charla molesta | «Si tenés una foto de referencia, mandala.» |
| 26, 28, 58, 76, 101, 142 | «Con eso te dice si puede y cuánto sale» | Nadie sabe si con eso le alcanza. Lo que promete la publicidad [obliga a quien la hace](https://www.argentina.gob.ar/normativa/nacional/ley-24240-638/texto) (ley 24.240, art. 8) | «Es lo primero que necesita para responderte.» |
| 54 y 56 | «…con el pelo a la vista. Son lo que ordena la cara.» | En F05 y F09 el borde es marcado y el pelo no se ve (`proyectos.json:283,384`). Y ofrece orientar por foto sin que Jenny lo haya aceptado | «Cejas peinadas y definidas, como parte del maquillaje. Si buscás diseño o laminado, preguntale.» |
| 88 y 93 | «…quién hizo el resto», «su historia corta» | Falso en los nueve. SEO había escrito algo cierto (`seo-y-comercial.md:73`) | «Cada uno cuenta qué se hizo en los ojos, la piel y los labios.» |
| 97 | «Maquillaje y peinado para producciones» | Agenda, punto 3. Además la 99 pide looks y citación, y el formulario no tiene esos campos | «Maquillaje para producciones» |
| 111 y 113 | «Empiezo por preguntar…», «la piel, que se lleva la mayor parte del tiempo» | Método inventado, en primera persona. Repite la promesa de Ana: «Primero te escucho, después te maquillo» (`home.ts:58`) | «Jenny Rojas es makeup, hair & brow artist y trabaja en Buenos Aires.» Nada más, hasta el audio |
| 141 | «La fecha queda tomada recién cuando ella te la confirma» | Es la frase de Ana (`anamakeup-def/web/src/content/preguntas.ts:9`). Se repite en el formulario de producciones (`Pedido.astro:87`). También «tenés en mente» (75; `home.ts:46`) | «Hasta que Jenny te diga que sí, la fecha sigue libre.» |
| 145 | «Si falta un crédito es porque todavía no está confirmado» | Le cuenta a la visita que se publica sin confirmar. Ninguna clienta pregunta esto | Borrar la pregunta |

**Láminas.** D: «¿Qué día es?» → «¿Para qué día?». «Decime el día y dónde vas a estar. Con eso ya sé con qué luz te van a ver» no es cierto: falta la hora y si es adentro o afuera. A: «Contame la fecha, el lugar y la ocasión» es casi la de Ana (`home.ts:73`) → «Escribile con el día y el barrio».

**Títulos de `proyectos.json`.** Cinco de nueve nombran el fondo, el encuadre, la ropa o el ramo, contra la regla del equipo de titular por maquillaje.

| Línea | Hoy | En su lugar |
|---|---|---|
| 209 | Cejas a contrapelo. Peinarlas hacia arriba no es a contrapelo, y en sentido figurado quiere decir «a la fuerza» | Cejas hacia arriba |
| 314 | Piel junto al ventanal | Piel satinada |
| 366 | Cacao y lentejuelas | Labio cacao, de noche |
| 467 | Frente y perfil | Línea corta |
| 515 | Blanco y eucalipto | Durazno y terracota |
| 561 | Raya diplomática | Terracota y rosa |

**Resúmenes.** 417, «Con la sonrisa todo sube un poco» → «Labio rosa ladrillo con gloss, pestañas largas y rubor cálido». 468 vende una cola sin crédito → «Línea corta en el ojo, rubor alto y labio rosa tostado». 516, «que no compite con ninguno» → «Terracota en el pliegue, línea negra y labio durazno mate». Un color que «no le discute» al otro es un hallazgo. Con «lo sostiene», «ordena el resto», «corta el orden» y «les deja el destello» (263, 316, 368, 469) ya es un tic, y suena a inteligencia artificial.

## 5. Riesgos que nadie nombró

1. **Ana y Jenny compiten.** Ana declara formación en Veroluna y con Mauro De Brito (`anamakeup-def/web/src/content/inicio.ts:45-51`). Si Jenny es la de las notas de GENTE, asistió a Vero Luna, y @mauromaxdebrito, que parece ser el mismo peinador, figura en F03. Los dos sitios apuntan a «maquilladora para producciones» y a cejas en Buenos Aires, con el mismo responsable. Si las dos hacen anuncios, una le sube el precio a la otra. *Hacer:* contárselo a las dos, repartir búsquedas y zonas, y comparar los textos antes de publicar.
2. **Una cara conocida al lado de un nombre ajeno parece un aval.** En noviembre de 2025 un juzgado de Mar del Plata condenó a una aerolínea a pagar más de 24 millones de pesos por usar la imagen de una mujer en su web sin autorización ([Marval](https://www.marval.com/publicacion/condenan-a-una-aerolinea-por-uso-indebido-de-imagen-17415), leído en el buscador). «Ya estaba publicada» no es un permiso.
3. **Retirar una foto no la borra.** Quedan el original y entre 23 y 91 archivos derivados por trabajo en el historial de git, además de las copias de Netlify y de Google Imágenes. La privacidad invita a pedirlo «en cualquier momento». *Hacer:* un procedimiento escrito, y no subir derivados de fotos sin permiso.
4. **Su usuario de Instagram también es una dirección web.** La terminación `.makeup` existe, está abierta a cualquiera y sale menos de dos dólares el primer año y unos quince después ([Dynadot](https://www.dynadot.com/domain/makeup.html), [OVH](https://www.ovhcloud.com/en/domains/tld/makeup/), en el buscador). SEO comparó cuatro dominios y no miró `jennyrojas.makeup`. Si lo registra otra persona, puede hacerse pasar por ella letra por letra.
5. **¿Jenny factura?** Ningún informe lo pregunta, y una marca lo pide antes de confirmar. Además, vender a consumidores por internet exige mostrar el [formulario Data Fiscal](https://www.argentina.gob.ar/servicio/obtener-el-formulario-de-data-fiscal). No pude confirmar si alcanza a una web que solo recibe consultas.
6. **Su teléfono en una página pública no tiene vuelta atrás.** Antes de cargarlo, una línea de trabajo separada de la personal.
7. **Casi todo lo que el sitio afirma lo dedujo el equipo.** Las 41 notas, los tonos, la luz y el método salieron de mirar diez fotos bajadas de Instagram. Si a Jenny no le suenan, hay que rehacer el contenido, no corregir una frase.

## 6. Lo que sobra

| Sacaría | Qué se pierde | Vuelve cuando |
|---|---|---|
| Panel, base y copias del **primer** lanzamiento. Tomás lo pidió: se posterga, no se borra | Jenny no edita sola; cada cambio pasa por Tomás | Tres trabajos con permiso esperen turno, y alguien firme los parches |
| Agenda y calendario | Nada que hoy use alguien | Jenny lo pida |
| Páginas de Peinado, Cejas y Preguntas | Tres direcciones que igual no se indexan | Haya tres fotos propias de cada oficio y cinco respuestas de ella |
| F01 y F11, también en las propuestas | Dos trabajos, y la luz «al sol» de D | Jenny diga que son suyos |
| 56 de las 72 páginas de propuestas (son 18 por letra). Quedan Inicio, Portfolio, un trabajo y Contacto | Comparar páginas que usan el mismo kit | Haya una ganadora |
| Los filtros | Nada, con siete trabajos | Haya doce |
| Los tonos, y las notas que Jenny no leyó | Detalle en la ficha | Las lea |

## 7. Preguntas para la próxima ronda

1. **Auditoría técnica y Arquitectura:** tu primer paso publica sin base. ¿En qué archivo vence una foto provisoria y a dónde llega un pedido de producción ese día?
2. **Competencia:** tu hueco es «cada trabajo firmado» y hoy hay cero créditos verificados. ¿Qué distingue a Jenny mañana, sin usar esa frase?
3. **Dirección de arte:** sacale a A la foto F03 y la palabra «cejas». ¿Qué queda, y por qué la seguís recomendando?
4. **UX/UI:** tus cuatro estructuras no están en ninguna lámina. ¿Cuál se construye en cada letra, y qué mediciones tuyas dejan de valer?
5. **Contenido e Instagram:** en tu informe F11 pide permiso antes de usarse; en el archivo que lee el programa la marcaste «publicada-antes». ¿Cuál de las dos firmás?
6. **Portfolio:** si F10 dice que no, de tus tres categorías queda una. ¿Por qué construir un filtro que se cae con una respuesta de WhatsApp?
7. **SEO y comercial:** si mañana Ana y Jenny prenden anuncios para «maquilladora para producciones», ¿a cuál de las dos le decís que no?
8. **Panel y seguridad:** escribiste que sin una persona con nombre no lo publicarías. No hay nombre. ¿Votás por salir sin panel?
9. **Conversión:** todos los textos dicen que con tres datos Jenny pasa el precio. ¿Quién te lo dijo?
10. **Coordinación:** ¿qué día le escriben a Jenny?

**Las cinco preguntas que le mandaría hoy:** (1) ¿cuál es tu WhatsApp de trabajo, y facturás?; (2) de estas diez fotos, ¿cuáles maquillaste vos y en cuáles peinaste?; (3) ¿quién sacó la de la sombra lila y la del ventanal?; (4) ¿les pedís el sí por escrito a las cuatro personas que ya tienen crédito?; (5) un audio de dos minutos: ¿qué hacés primero cuando maquillás, y por qué?

## Contra mi propio informe

Juzgué láminas como si fueran sitios, y una lámina puede fallar donde el sitio no. «Parece ser Jenny» es una predicción mía hasta que cinco personas miren la portada. La textura la miré a ojo. Y tampoco yo hablé con Jenny: si contesta que peina, que la mano es suya y que F03 está autorizada, se cae la mitad de mis objeciones y yo votaría distinto.
