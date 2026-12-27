# 04 · UX/UI: dos públicos, un portfolio, cuatro estructuras

> **Informe de la primera ronda.** Se conserva como lo entregó cada especialista. Lo que cambió después está en [`docs/debate/02-decisiones.md`](../debate/02-decisiones.md).

Especialista en UX/UI · 27/12/2026 · Para decidir el mapa, la estructura de las propuestas, los formularios y el recorrido del panel.

**Cómo leerlo.** **[M]**: medido en esta sesión con Chromium, sobre la copia local del sitio o sobre bocetos hechos con las fotos reales. Las páginas enlazadas las vi en el buscador, sin abrirlas. **Nada se probó en un iPhone, en Safari ni dentro de Instagram:** acá no hay teléfonos. Los bocetos y la prueba del visor quedan en `/tmp/claude-0/s/582271660321/scratchpad/ux-ui/`, fuera del repositorio.

## En diez líneas

1. **Hoy la primera pantalla no muestra ningún trabajo.** A 360×640, la primera foto de Inicio empieza a 671 px y la de un trabajo, a 651 [M].
2. **Los dos públicos comparten la primera pantalla y se separan después.** Arriba, el trabajo. Luego, la clienta tiene WhatsApp a un toque y la producción, un pedido propio.
3. **Cuatro estructuras:** A, una foto por vez · B, tablero con ficha · C, el look por partes · D, dos puertas. En las cuatro entran foto, oficio, ciudad y contacto a 360×640 [M].
4. **B es la que mejor crece.** Un portfolio de 80 trabajos sin paginar mide ahí 18 pantallas; en A, 29; en D, 68. En C, 16, pero recortando a mano cada detalle [M].
5. **Las categorías son páginas y filtros a la vez:** cada filtro es un enlace.
6. **Con nuestra propia regla de tres trabajos, hoy queda una sola categoría.** Propongo «Natural» (5) y «Marcado» (4).
7. **El visor vive en la página del trabajo y Atrás lo cierra.** El mecanismo pasó 13 de 13 comprobaciones [M].
8. **Consulta de clientas:** ningún campo obligatorio si hay WhatsApp. **Pedido de producción:** cinco.
9. **Sin número no se dibuja ningún botón de WhatsApp.** Quedan el mensaje de Instagram, único canal confirmado, y un formulario que guarda.
10. **Se juzga a 360×640 y 390×664.** 390×844 es la pantalla del iPhone, no lo que se ve al abrir.

## 1. Los dos públicos y sus tareas

| | En 5 segundos | En 30 segundos | En 2 minutos |
|---|---|---|---|
| **Clienta particular** | ¿Es la Jenny que vi en Instagram? ¿Hace lo que necesito? ¿Cómo le escribo? | ¿Hay un look como el que quiero? ¿Cómo queda la piel de cerca? | ¿Dónde atiende? ¿De qué depende el precio? ¿Qué le cuento? |
| **Producción:** marca, fotógrafo, productora, agencia, creadora | ¿Tiene este nivel? ¿Toma producciones? | ¿Qué hizo ella y qué hizo el resto? ¿Rinde en estudio, de día y de noche? | ¿Cubre pelo y cejas? ¿Cómo pido una fecha? ¿Lo puedo reenviar? |

**Tareas, por importancia.** *Clienta:* (1) reconocerla y saber qué hace, (2) encontrar un look parecido, (3) escribirle con ese look como referencia, (4) saber lugar y condiciones, (5) mandárselo a una amiga. *Producción:* (1) juzgar nivel y variedad, (2) leer créditos, (3) pedir una fecha, (4) reenviar un trabajo a su equipo, (5) guardar el contacto.

- **Quien llega de Instagram ya vio las fotos.** La web tiene que darle lo que el feed no da: la foto grande, qué hizo Jenny y qué hizo otra persona, y cómo pedirle algo.
- **Lo que hoy contesta el sitio [M]:** oficio y zona. No muestra una foto, el WhatsApp no existe, «Producciones» es una línea sin enlace (`Services.tsx:19`) y el primer mail aparece a 9.910 px, después de quince pantallas.

## 2. Mapa del sitio

| Dirección | Qué es | Al lanzar | ¿Se indexa? Con los mínimos de SEO |
|---|---|---|---|
| `/` · `/portfolio/` | Inicio y todos los trabajos. Conservan su dirección | Sí | Sí |
| `/portfolio/[categoria]/` | `natural`, `marcado`; después `eventos`, `editorial`, `marcas`, `cejas`, `peinado` | Con tres trabajos | Con seis y texto propio |
| `/portfolio/[trabajo]/` | `sombra-lila-metalizada`. No lleva la categoría: reclasificar no rompe enlaces | De a uno, al cerrar permiso y créditos. Hoy los nueve son borrador | Con crédito de la foto y 60 palabras |
| `/producciones/` | Qué hace en una producción, trabajos y pedido, en una página | Sí | Cuando Jenny confirme que las toma |
| `/servicios/` | Los tres oficios en una pantalla. Es opcional: el menú lleva directo a cada uno | Sí | Sí |
| `/maquillaje/` | El servicio con material propio. Es el que se construye en las propuestas | Sí | Sí |
| `/cejas/` · `/peinado/` | Mientras falten fotos, un párrafo en `/servicios/` | Con fotos suyas de ese oficio. Hoy: una a confirmar (F10) y ninguna | Con cuatro |
| `/sobre-jenny/` | Quién es y cómo trabaja | Con retrato y texto aprobado. Antes, dos líneas en Inicio | Sí |
| `/contacto/` | Las dos salidas. Recibe el trabajo de referencia | Sí | Sí |
| `/preguntas/` | Respuestas de Jenny | Con cinco confirmadas; hoy hay cero | Sí |
| `/disponibilidad/` | Una línea por mes: «Tomo trabajos para marzo». Vence sola | Apagada: lleva a `/contacto/` | No |
| `/privacidad/` · `/gracias/` · no encontrada | Legales, confirmación sin JavaScript, salida al portfolio | Sí | No |
| `/panel/` | El acceso de Jenny | Con ingreso | No |

`/novias/`, `/eventos/`, `/contenido-para-redes/`, `/clases/` y `/en/` no se crean, ni como «próximamente», hasta que Jenny los confirme. Enlaces viejos, como en SEO (sección 6). Queda por cerrar `/admin/`: SEO pide 404 y Panel, redirigir.

### ¿Categorías como páginas o como filtros?

**Las dos cosas, con un solo mecanismo: el filtro es un enlace a la página de la categoría.** Sin JavaScript, navega. Con JavaScript, cambia la grilla en el lugar, actualiza la dirección y anuncia «5 trabajos»; Atrás vuelve al filtro anterior. Solo filtros, como hoy, no tienen página para Google ni vista previa al compartir. Solo páginas, obligan a recargar para comparar.

- **Umbrales propuestos.** La línea de filtros aparece con dos categorías de tres trabajos o más; si no, no hay filtros. La que baja de tres sale de la línea y conserva su página.
- **Los tipos de hoy no alcanzan.** Portfolio reparte los nueve trabajos en Beauty 6, Eventos 2 y Editorial 1 (`contenido/proyectos.json`): pasa uno, y «Beauty» es lo que sobra. Por oficio es peor: los ocho publicados le acreditan maquillaje; ninguno, peinado ni cejas (`content.ts:132-227`).
- **Natural** (F01, F04, F06 con F09, F07, F11) y **Marcado** (F02, F03, F05, F10) pasan la regla, se ven en la foto y contestan lo que pregunta una clienta. Aguantan aunque F01 y F11, sin ningún crédito, no salgan: quedan 3 y 4. Jenny los corrige en dos minutos. El tipo de trabajo queda en la ficha y sube a filtro cuando junte tres.

## 3. Cuatro estructuras de Inicio

| | A · Una foto por vez | B · Tablero | C · El look por partes | D · Dos puertas |
|---|---|---|---|---|
| **Unidad** | Un trabajo por pantalla | Grilla con ficha | Un rasgo del rostro | Una decisión |
| **Orden** | F03 → F10 → los tres oficios en una línea → F04 → producciones en dos líneas → F05 y F02 → los nueve → contacto | Los nueve → «Sumar a Jenny a tu producción» → los tres oficios → Jenny en dos líneas → contacto | Una mano maquillando → ojos y cejas → piel → labios → cómo es trabajar con ella → **contacto** → looks enteros → quién es | Foto y dos puertas → servicios con foto → qué pasa después de escribir → seis trabajos → producciones, con el primer grupo del pedido → Jenny → consulta |
| **Cómo se navega** | Se baja; el resto, en «Menú» | Tres pestañas fijas arriba, sin menú. En escritorio, columna fija a la izquierda | Enlaces a cada rasgo y «Menú» | Puertas y «Menú». Se puede seguir de largo sin elegir |
| **Dónde está el contacto** | En texto arriba, en el cierre y en la barra al bajar | Pestaña «Contacto»; en escritorio, botón fijo en la columna | En texto arriba, a mitad de página y en la barra | En la primera pantalla; en escritorio, la consulta acompaña toda la página |
| **A quién le sirve más** | Moda, y quien decide por estética | Productoras, marcas y fotógrafos | Creadoras y clientas que miran la técnica | Clientas con fecha y producciones apuradas |
| **Qué arriesga** | Una sola foto no muestra variedad, y F03 espera el crédito de quien la sacó | Parecerse al feed; servicios abajo | Depende de frases que Jenny no escribió | Pide decidir antes de mostrar más trabajo |

### Primera pantalla a 360×640

```text
A · Una foto por vez     B · Tablero              C · El look por partes   D · Dos puertas
+----------------------+ +----------------------+ +----------------------+ +----------------------+
|Jenny Rojas       Menú| |Jenny Rojas           | |Jenny Rojas       Menú| |Jenny Rojas       Menú|
|######################| |Maquillaje, peinado...| |######################| |######################|
|######################| |[Trabajos] Prod. Cont.| |######################| |######################|
|######################| |Todos 9 Natural 5 Mar.| |######################| |######################|
|######## F03 #########| |########## ###########| |######## F09 #########| |######## F04 #########|
|## un solo trabajo ###| |## F03 ### ## F10 ####| |### mano y pincel ####| |#### luz natural #####|
|#### 360 x 432 px ####| |########## ###########| |#### 360 x 330 px ####| |#### 360 x 288 px ####|
|######################| |########## ###########| |######################| |######################|
|######################| |########## ###########| |######################| |Maquillaje, peinado y |
|######################| |########## ###########| |Soy Jenny Rojas.      | |cejas en Buenos Aires |
|######################| |Lila metal. Cejas a ..| |Maquillaje, peinado y | |+--------+ +---------+|
|######################| |Maquillaje  Maquillaje| |cejas en Buenos Aires.| ||Para mí | |Para una ||
|Maquillaje, peinado y | |########## ###########| |[Ojos y cejas][Piel]..| ||        | |producc. ||
|cejas en Buenos Aires | |## F09 ### ## F04 ####| |Escribime             | |+--------+ +---------+|
|Ver todos · Escribirle| |########## ###########| |                      | |Escribirle directo    |
|                      | |########## ###########| |                      | |### asoma Maquillaje #|
+----------------------+ +----------------------+ +----------------------+ +----------------------+
```

### Primera pantalla a 1440×900

```text
A                                                B
+----------------------------------------------+ +-----------------------------------------------+
|Jenny Rojas  Portfolio Producciones … Contacto| |Jenny Rojas  | Todos 9  Natural 5  Marcado 4   |
|                    ######                    | |Maquillaje.. | ########## ########## ##########|
|Maquillaje,       ##########   F03 a sangre   | |[Trabajos]   | #  F03   # #  F10   # #  F09   #|
|peinado y cejas   ##########   1440 × 828     | |Producciones | ########## ########## ##########|
|en Buenos Aires   ##########                  | |Contacto     | ficha      ficha      ficha     |
|Ver el trabajo >   ########                   | |             | ########## ########## ##########|
|               ##################             | |[Pedir fecha]| #  F04   # #  F05   # #  F02   #|
|            ########################          | |WhatsApp, IG | ########## ########## ##########|
+----------------------------------------------+ +-----------------------------------------------+
C                                                D
+----------------------------------------------+ +-----------------------------------------------+
|Jenny Rojas  Portfolio Producciones … Contacto| |Jenny Rojas  Portfolio Producciones … Contacto |
|Soy Jenny Rojas.      ########################| |#########################|Consultar            |
|Maquillaje, peinado   ##### F09 apaisada #####| |########   F04   ########|(Para mí)(Producción)|
|y cejas en Bs. As.    ###### 780 × 520 #######| |######  1040 × 540  #####|¿Qué necesitás?      |
|[Ojos y cejas]        ####### una mano #######| |#########################|¿Para cuándo?        |
|[Piel]  [Labios]      ##### maquillando ######| |Maquillaje, peinado y    |¿En qué zona?        |
|Escribime             ########################| |cejas en Buenos Aires    |[Abrir WhatsApp]     |
|Ojos y cejas: asoman dos detalles             | |[Maquillaje][Peinado]... |(queda fijo al bajar)|
+----------------------------------------------+ +-----------------------------------------------+
```

| Medido en los bocetos [M] | A | B | C | D |
|---|---|---|---|---|
| **360×640** · foto principal | 68 % del alto | 4 trabajos | 52 % | 45 % |
| **360×640** · título / contacto, en px | 498–562 / 566–610 | 38–57 / 66–114 | 396–485 / 545–589 | 354–418 / 531–575 |
| **390×844** · qué se suma | Asoma el segundo trabajo | Dos filas enteras y la tercera | «Ojos y cejas», con dos detalles | El servicio Maquillaje |
| **1440×900** · foto / título, en px | Todo el ancho / 156–334 | 6 trabajos / 74–117 | 780×520 / 128–285 | 1040×540 / 632–680 |

### Páginas interiores

| | Portfolio | Página de un trabajo | Producciones |
|---|---|---|---|
| **A** | Una foto entera y dos medias, repetido | Primera pantalla: solo la foto (532 px). Después título, texto, detalles y créditos al final. Asoma el siguiente | F03, qué hace, tres trabajos grandes y el pedido al final |
| **B** | Dos vistas con dirección propia: Fotos y Lista (miniatura, qué hizo Jenny, equipo, fecha) | Tira que se desliza y ficha de cinco renglones: qué hizo Jenny, equipo, luz, fecha, publicación. «Mandar» a la vista | El pedido empieza en la primera pantalla (252 px); los trabajos, debajo |
| **C** | Tres grupos por rasgo, con la matriz de `proyectos.json`. Cada detalle lleva al look entero | El look y debajo cada rasgo, con su detalle y una frase de Jenny `[A confirmar con Jenny]` | Cómo trabaja en el set, paso a paso `[A confirmar con Jenny]`, y el pedido |
| **D** | Una columna de hasta doce elegidos, con «Quiero algo así»; el resto, en grilla | Foto cuadrada, dos líneas y el botón en la primera pantalla; debajo, el servicio y tres parecidos | Foto baja, qué va a responder Jenny y el pedido (464 px) |

**Lo que mandan las fotos.** Las portadas van en proporción fija, nunca en alto de ventana. El título va encima de la foto solo en A y en escritorio, en tinta oscura: sobre el gris de F03 el contraste mínimo es 6,6:1; en blanco no pasa de 2,8:1 [M]. Con el título de SEO, de tres líneas, la foto de A baja a 396 px o el contacto se sale de la pantalla [M]. En escritorio solo F03 y F04 dan para pantalla completa; F09 llega a 780 px y por eso C no abre a media pantalla. Los topes de cada recorte están en `contenido/fotos/catalogo.json`. Un detalle se rotula como detalle, no como otro trabajo.

## 4. Portfolio

| | Con 9 | Con 80 |
|---|---|---|
| **Orden** | El que elige Jenny | Hasta seis fijados por ella y después lo más nuevo |
| **Filtros** | Dos, o ninguno | Hasta seis, con cantidad, en dos renglones. Nunca en una fila que se desliza |
| **Por página** | Todos | 24. «Ver más» es un enlace a `?pagina=2`; con JavaScript suma en el lugar y Atrás vuelve al mismo trabajo ([Baymard](https://baymard.com/blog/return-same-place)) |
| **Largo sin paginar [M]** | A 3,5 pantallas · B 3,0 · C 3,8 · D 7,8 | A 29 · B 18 · C 16, si alguien recorta cada detalle · D 68 |
| **Página de un trabajo** | Pensada para **una** foto: ocho de nueve tienen una sola. La completan los detalles | De tres a ocho fotos |

**Visor a pantalla completa.** Un toque en la grilla abre la página del trabajo, donde están los créditos y el contacto; un toque en la foto abre el visor. Una dirección por vista.

| Aspecto | Comportamiento |
|---|---|
| Atrás | Cierra el visor y deja la página donde estaba. Hoy **saca del sitio** [M]. Regla: abrir suma un solo paso al historial; cerrar por cualquier lado lo limpia. Así tampoco choca con Chrome en Android, que [ya cierra los diálogos con Atrás](https://groups.google.com/a/chromium.org/g/blink-dev/c/jM5au7yYzHM) |
| Teclado y foco | Flechas, Inicio, Fin y Escape. Tab no sale. Al cerrar, el foco vuelve a la foto que se estaba mirando |
| Gestos y zoom | Se desliza con el desplazamiento nativo y se amplía con el pellizco del navegador, que nunca se bloquea. Botones abajo, de 48 px, a 24 px de los bordes: ahí deslizar es «Atrás». En escritorio, «Ampliar» solo si el archivo da más de lo que se ve (F03 y F04) |
| Lector de pantalla | `<dialog>` con el nombre del trabajo, texto real de cada foto y «Foto 2 de 3» como estado |
| Imagen | Entera, sin recorte ni tinte. Carga la actual y la siguiente. Hoy abre sin fondo y con la X blanca sobre crema (`Lightbox.tsx:56`) |
| Enlace | `…/labio-coral-a-pincel/#foto-2` abre esa foto. Sin JavaScript, la foto abre su archivo |

**Entre trabajos y para compartir.** Cada página termina con el siguiente trabajo, con foto, y «Volver al portfolio», que deja en el mismo lugar (`/portfolio/#sombra-lila-metalizada`). Para compartir: «Mandar por WhatsApp» ([`https://wa.me/?text=…`](https://faq.whatsapp.com/5913398998672934/), que no necesita el número de Jenny) y «Copiar enlace», con vista previa propia de cada trabajo.

## 5. Celular y navegador de Instagram

- **Cabecera** de 52 px que se va al bajar. «Menú», con la palabra. Adentro: Portfolio, Producciones, Servicios con sus páginas, Sobre Jenny, Contacto, Instagram y «Escribirle a Jenny». Entra entero en 540 px [M]. Atrás y Escape lo cierran; sin JavaScript, baja al pie, que tiene lo mismo.
- **Una sola acción fija**, de 56 px más el área segura (`max(8px, env(safe-area-inset-bottom))`). Aparece cuando el contacto dejó de verse. Se oculta en Contacto, sobre los formularios, con el teclado, el menú o el visor abiertos. Dice «Escribirle a Jenny»; en Producciones, «Pedir una fecha». En B son las pestañas de arriba y no hay barra.
- **Tamaños:** 48 px en lo principal, 44 como mínimo, 8 px entre objetivos. Hoy 17 de 37 no llegan a 44 [M].

| Dentro de Instagram | Regla |
|---|---|
| La ventana es más baja; no encontré una medida publicada | Lo esencial, en los primeros 640 px de alto |
| Las unidades de alto no son confiables: en el de Facebook, `svh` y `lvh` cambian al bajar ([WebKit 255852](https://bugs.webkit.org/show_bug.cgi?id=255852)) | Nada de `100vh`. Fotos por proporción |
| WhatsApp puede abrir una pantalla intermedia, o no abrir ([reporte](https://developers.secure.facebook.com/community/threads/1025059712964126)) | Enlace `https://wa.me/…` común, en la misma ventana. Al volver: «¿No se abrió? Copiá el mensaje» |
| Puede recargar la página al volver | Lo escrito y el estado se guardan en la sesión |
| En Android no existe el botón nativo de compartir ([MDN 8.1.14](https://www.npmjs.com/package/@mdn/browser-compat-data): `webview_android: false`) | «Copiar enlace» siempre a la vista |

## 6. Los dos formularios

Textos, ayudas y errores: los de Conversión, sección 5. Acá, la experiencia y en qué me aparto.

| | Consulta de clienta · `/contacto/` | Pedido de producción · `/producciones/#pedido` |
|---|---|---|
| **Empieza con** | «Escribirle directo», arriba de todo y sin completar nada | «Cinco datos obligatorios. Si tenés el brief, pegalo al final», y un mail a la vista `[A confirmar con Jenny: el mail]` |
| **Campos, en orden** | ¿Qué necesitás? · ¿Para cuándo? · ¿En qué zona? · ¿Algo más? · Tu nombre | Tipo de producción* · ¿Qué necesitás?* · Cantidad de modelos · Fecha* o «a definir» · Duración · Ubicación · Tu nombre* · Marca, estudio o medio · Mail o WhatsApp* · Información adicional |
| **Obligatorios** | Ninguno: lo vacío no aparece en el mensaje | Cinco (*) |
| **Errores** | Nunca frena. Una fecha pasada solo avisa | Texto junto al campo; con dos o más, resumen arriba con enlaces y el foco ahí. El botón nunca se apaga |
| **Al enviar** | WhatsApp se abre en el mismo toque. Al volver: «Falta un paso: enviarlo», con abrir de nuevo y copiar | Primero se guarda, después se dice «Recibimos tu pedido»: número, resumen para copiar y «La fecha queda tomada recién cuando Jenny te la confirme» |
| **Si falla** | El mensaje queda para copiar | «No pudimos enviarlo. Lo que escribiste sigue acá» |
| **Largo a 360 px [M]** | 828 px, 1,3 pantallas | 1.655 px, 2,6 pantallas, en tres grupos |

**Si falta el número de WhatsApp, como hoy:**

- Es un solo dato. Vacío o inválido, no se dibuja ningún enlace de WhatsApp, y la compilación falla si aparece el de relleno. La acción fija dice lo mismo y lleva a `/contacto/`, con las dos salidas en la primera pantalla: «Mensaje por Instagram» y el formulario.
- `ig.me/m/jennyrojas.makeup` abre el chat sin texto escrito: [Meta solo documenta `ref`](https://developers.facebook.com/docs/messenger-platform/instagram/features/ig-me-links). El botón copia el mensaje y avisa: «Copiamos tu mensaje. Pegalo en el chat».
- El formulario suma dos obligatorios, nombre y «¿Dónde te responde?», y se guarda en el servidor (987 px [M]).
- En las propuestas, el botón muestra el mensaje con el rótulo «Demostración». Nunca un número de ejemplo: puede ser de alguien.
- **Sin un canal probado de punta a punta, el sitio no se publica.**

## 7. El panel en el iPhone de Jenny

Pantallas, permisos y reglas, en el informe 08. Acá, las cinco tareas y su recorrido mínimo.

| Tarea | Recorrido mínimo | Tope |
|---|---|---|
| **1. Subir un trabajo** | Ícono del teléfono → ＋ → elegir fotos, que suben solas → una pantalla: qué hiciste, título, quién más trabajó, permiso → una frase para la portada → ver cómo queda → «Publicar» | 3 min |
| **2. Contestar una consulta** | Aviso → la consulta → «Responder», que abre el chat o el mail con el saludo escrito. Queda «En conversación» | 3 toques |
| **3. Sacar una foto ya** | Trabajos → el trabajo → «Retirar ya» → confirmar. Dice cuándo dejó de verse | 30 s |
| **4. Cambiar contacto o meses** | Más → Ajustes → WhatsApp, zona o «Tomo trabajos para…». Vale al guardar, con «Deshacer» | 45 s |
| **5. Elegir qué abre el portfolio** | Trabajos → fijar arriba → «Subir» o «Bajar» → verlo a tamaño de celular → guardar | 1 min |

**La tarea 1, con tres fotos:** entrar 10 s · elegir 20 · qué hice y estilo 10 · título 15 · equipo 25 · permiso 20 · frase de la portada 20 · las otras fotos 10 · revisar y publicar 20 = **2:30**. Con seis, como pide Panel, 2:45. Es un presupuesto: se cronometra con ella.

- **Permiso y créditos, una vez por trabajo,** aunque la base los guarde por foto. Sin permiso, el botón dice «Guardar sin publicar».
- **Las otras fotos se describen con un toque:** rostro, ojos, piel, labios, pelo o manos. Sale «Detalle de los ojos, Lila metalizado». Si abre el panel dentro de Instagram, avisa: «Abrilo en Safari».

## 8. Criterios de aceptación

**P**: propuestas y sitio final. **F**: solo el sitio final.

| # | Criterio | Cómo se comprueba | Hoy |
|---|---|---|---|
| 1 P | A 360×640 y 390×664, Inicio muestra nombre, oficio, ciudad, trabajos en el 40 % de la pantalla o más y una acción de contacto entera | Captura y medición | Sin foto |
| 2 P | A 1440×900, lo mismo en los primeros 720 px | Ídem | Cumple |
| 3 P | Primera foto a 210 px o menos en Portfolio y a 120 o menos en un trabajo | Medición | 499 y 651 |
| 4 P | De Inicio a un trabajo, un toque; a escribirle, uno desde cualquier página; al pedido, dos | Recorrido automático | Sin pedido |
| 5 P | Inicio mide 9 pantallas o menos a 360×640 | Medición | 17,1 |
| 6 P | Lo fijo ocupa 15 % del alto o menos y no tapa campos, botones ni caras | Capturas al bajar | Cumple |
| 7 P | Lectura y campos a 16 px o más; nada por debajo de 14; hasta 20 % del texto bajo 16 | Script | 74 % bajo 16 |
| 8 P | Objetivos de 44×44 px o más, salvo enlaces en un párrafo | Script | 17 de 37 fallan |
| 9 P | A 320 px no hay desplazamiento lateral; se amplía al 200 % y con pellizco | Medición; sin `maximum-scale` | — |
| 10 P | Contraste 4,5:1 en texto y 3:1 en bordes y foco. Sobre foto, medido en el peor píxel. Ningún texto sobre una cara | axe y medición | Falla |
| 11 P | Sin JavaScript: título, todas las fotos, créditos, filtros, menú y contacto | Navegador con JavaScript apagado | Inicio en blanco |
| 12 P | Atrás cierra visor y menú, y vuelve al mismo lugar y filtro | Las 13 comprobaciones del visor | Sale del sitio |
| 13 P | Todo con teclado, foco visible y nunca tapado. Escape cierra menú y visor | Guion | El menú no cierra |
| 14 P | Cada foto se anuncia una vez, con lo que se ve del maquillaje; filtro activo y «Foto 2 de 3» se anuncian | VoiceOver y TalkBack en F; árbol de accesibilidad en P | — |
| 15 P | Nada avanza solo; con movimiento reducido no hay desplazamientos | Revisión | — |
| 16 P | «Qué hizo Jenny» en cada trabajo; ningún nombre sin verificar; ninguna categoría con menos de tres; nada dice «reservado» | Búsqueda y lectura | Falla |
| 17 P | Sin número, cero enlaces a WhatsApp; con número, todos iguales | Búsqueda en la compilación | De relleno |
| 18 F | Formularios: errores claros, nada escrito se pierde, un doble toque no duplica, andan sin JavaScript | Pruebas de punta a punta | No hay |
| 19 F | LCP de 2,5 s o menos y CLS de 0,05 o menos en celular simulado; primera foto de 120 KB o menos | Lighthouse | 7,0 s |
| 20 F | En iPhone y Android, desde el enlace del perfil de Instagram: filtrar, volver, ampliar, escribirle, regresar, completar una fecha y copiar un enlace | Guion en la mano | Nunca probado |
| 21 F | Cinco personas de cada público: cuatro dicen en 5 s qué hace y dónde; cuatro encuentran su contacto en 30 s | Prueba moderada | — |
| 22 F | Jenny sube sola un trabajo de tres fotos en menos de 3 minutos, y otra vez una semana después. Retira una foto en 30 s y deja de verse en otro teléfono en un minuto | Cronómetro | Panel falso |

## 9. Lo que discuto

1. **Con el pedido y con Portfolio: las categorías no pasan nuestra propia regla.** SEO, Competencia, Conversión y yo pedimos tres trabajos por categoría, y así queda un solo botón. O filtramos por lo que se ve (Natural y Marcado), o no hay filtros hasta tener material. «Beauty» no le dice nada a una clienta.
2. **Con Competencia: «diez fotos alcanzan» para una grilla, no para nueve páginas.** Ocho de nueve trabajos tienen una sola. Antes que otra decisión de diseño, le pediría a Jenny los originales y tres tomas más de sus cuatro mejores trabajos. Es la hora que más rinde del proyecto.
3. **Con el pedido: 390×844 no es una primera pantalla.** Playwright registra 390×664 útiles para esos iPhone. Quien apruebe a 844 aprueba 180 px que nadie ve al abrir. El showroom tiene que mostrar 360×640 y 390×664.
4. **Con Conversión: un campo obligatorio es uno de más.** Si el botón solo abre un chat, un error en rojo no se justifica. Si no marcó nada, el mensaje sale más corto.
5. **Con Conversión: acepto el pedido en una sola página, con una condición.** Mide 1.655 px, más que los formularios de Ana que puntuamos peor: 1.508 y 1.568 (`anamakeup/docs/debate/puntajes/03-ux-ui.md`). Lo sostengo porque quien lo llena ya tiene el brief y no se pierde si Instagram recarga. Si en la prueba alguien lo abandona, se parte en dos pasos de unos 750 px [M].
6. **Con Conversión: dónde van las dos entradas.** Las quiere después de los trabajos. Por eso solo D las sube a la primera pantalla, debajo de una foto: es donde se comprueba. Si con D nadie llega antes a su contacto, bajan.
7. **Con Panel: «Título, foto 2 de 6» no describe una foto.** Cumple el campo y le falla a quien no ve. Mi alternativa cuesta un toque por foto.
8. **Con la comparación: cuatro portadas distintas miden la foto, no la estructura.** Pido un interruptor «misma portada», con F03 en las cuatro.
9. **C puede terminar copiando a Ana.** La que se eligió para ella habla en primera persona, con capítulos y firma (`anamakeup/docs/debate/02-decisiones.md`). Por eso C se ordena por rasgos del rostro y no como carta. Sin retrato ni frases aprobadas por Jenny, se evalúa la estructura, no se elige.
10. **Con el encargo: «la mayoría llega desde Instagram» no tiene un dato atrás.** Es razonable; se mide desde el primer día con el enlace del perfil.
11. **Mi apuesta, para que la rompan:** la portada y la página de trabajo de A, el portfolio y las producciones de B, y el contacto de D. De C, los detalles por rasgo dentro de cada trabajo.
12. **Contra mí:** los bocetos los hice y los medí yo, con textos cortos y sin una sola usuaria. Si cinco productoras prefieren mandar un mail, la mitad de la sección 6 sobra.
