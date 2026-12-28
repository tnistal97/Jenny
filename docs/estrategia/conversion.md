# Conversión: cómo el sitio de Jenny trae consultas

Optimización de conversiones · 27/12/2026 · Versión vigente, con [las decisiones del debate](../debate/02-decisiones.md). Los textos del sitio están en `contenido/textos.json` y los formularios en la rama `base/sitio`; Jenny todavía no leyó ninguno. Las fuentes externas se leyeron en el buscador, sin abrir la página: orientan, no prueban. **[Inferencia]** es criterio mío.

## En diez líneas

1. **Hoy no puede llegar ningún WhatsApp:** los seis enlaces de Inicio van a un número de relleno, y el formulario está escrito pero ninguna página lo muestra desde el 25/06/2026. El arreglo está preparado y espera el sí de Tomás.
2. Poner el número no alcanza. En un celular lento el botón tarda 6,6 segundos en verse, después hay ocho pantallas sin contacto, y «Producciones» es una palabra sin página.
3. **El punto de partida es el trabajo, no la fecha.** Cada trabajo sabe si su botón consulta o pide presupuesto; nadie declara quién es al entrar.
4. La clienta abre WhatsApp con el mensaje escrito. La producción manda un pedido.
5. **El sitio dice «recibimos» solo si alguien recibió:** la base o los formularios de Netlify. Si no hay ninguno, arma el mensaje y lo manda la persona.
6. La consulta no tiene campos obligatorios. El pedido trae los ocho datos que pidió Tomás, con cinco respuestas obligatorias, y acepta un brief pegado.
7. Inicio y Portfolio invitan a mirar. El resto invita a consultar, con una sola acción por pantalla.
8. Ningún texto compromete a Jenny: ni precio, ni plazo, ni método.
9. A Instagram se invita después de consultar. Hoy Inicio tiene diez salidas a Instagram y seis a WhatsApp.
10. La rúbrica pone 50 de 100 puntos en portfolio, impacto e identidad. La honestidad no suma puntos: es condición para que se evalúe.

## 1 · Por qué hoy no llega ninguna consulta

Medido en la compilación local del commit `177a4a7`, en un celular de 360×640. Lo publicado es [exactamente esa versión](../auditoria/produccion-vs-repositorio.md). Hoy solo pueden funcionar el mensaje directo de Instagram y, si la dirección es correcta, el email del pie.

| Qué pasa | Evidencia | Qué se pierde |
|---|---|---|
| El WhatsApp es de relleno | `content.ts:14`. 6 enlaces en Inicio, 3 en Portfolio, 4 en cada proyecto | Todo |
| No hay formulario | `Contact.tsx` existe y nadie lo importa: se desmontó en `0f62fdb`. «Contacto» lleva al pie (`Header.tsx:18`) | Casi toda producción |
| El botón tarda en verse | 6,5 a 6,7 s en tres mediciones (1,6 Mb/s, procesador ×4). Sin JavaScript no se ve nada hasta el pie | Quien llega con datos móviles |
| Ocho pantallas sin contacto | Del primer «Escribime» (416 px) al segundo (5.685 px) no hay ninguno. La barra fija está escrita y sin montar | Quien se convence mirando |
| Las fotos echan a la visita | Seis fotos de Inicio parecen abrir un trabajo y abren Instagram. En los cuatro proyectos con crédito, «Ver en Instagram» (553 a 602 px) está antes que la foto (604 a 653) y que el botón (1.054 a 1.103); en dos abre la cuenta de otra persona | Quien tocó para ver más |
| Producciones no tiene lugar | Es una línea sin enlace; en el celular ni muestra su descripción (`Services.tsx:28`) | Marcas, fotógrafos, agencias |
| Un mensaje para todo | «Quería consultar por un turno» en los seis enlaces. El del proyecto nombra el trabajo, y esa idea se conserva, pero saluda a «Jennifer» (`PortfolioExperience.tsx:157`) | Datos para responder |
| Promesas sin respaldo | «Turnos disponibles» (`content.ts:349`), valoración 5,0, ocho nombres sin confirmar | La confianza de quien contrata |
| Nadie se entera | No hay registro propio, y en el repositorio la medición está vacía | Saber qué funciona |

## 2 · Dos recorridos

### La clienta particular
Llega sobre todo desde Instagram y en el celular **[Inferencia]**: ya vio los trabajos y entra para saber cómo sigue; por eso el primer enlace de su bio va a Contacto (punto 8). En Argentina, entre siete y ocho de cada diez personas prefieren WhatsApp para hablar con un negocio, según estudios encargados por Meta ([Forbes](https://www.forbesargentina.com/negocios/la-nueva-guerra-meta-google-imperio-whatsapp-plan-reconfigurar-tradicional-modelo-comercio-digital-n92042) y el que cita Competencia).

| Pantalla | Su duda | Qué la resuelve | Qué hace |
|---|---|---|---|
| Inicio | ¿Es el estilo que busco? ¿Dónde está? | Un trabajo grande con «Maquillaje: Jenny Rojas» al lado; oficio y ciudad a la vista | «Ver trabajos» |
| Portfolio | ¿Hace algo para alguien como yo? | Siete trabajos distintos, nombrados por el maquillaje | Abre uno |
| Trabajo | ¿Me puede hacer algo así? | Qué se hizo, y qué parte es de otra persona | «Consultar por un look así» |
| Maquillaje | ¿Cómo se consulta y de qué depende el valor? | Las dos respuestas, antes del botón | «Consultar por maquillaje» |
| Contacto | ¿Qué le escribo? | Marca lo que necesita, o nada, y el mensaje se arma solo | «Abrir WhatsApp con mi consulta» |
| Al volver | ¿Le llegó? | «Falta un paso: enviarlo.» | Lo envía |

### Quien arma una producción
Llega por un crédito, por alguien del equipo o por Google, y muchas veces no decide sola **[Inferencia]**: necesita algo que pueda reenviar.

| Pantalla | Su duda | Qué la resuelve | Qué hace |
|---|---|---|---|
| Trabajo, por un enlace reenviado | ¿Quién hizo este maquillaje? | Vista previa con la foto; qué hizo Jenny y qué hizo otra persona | Mira otro trabajo |
| Inicio | ¿Tiene el nivel? | Lo más editorial, primero; «Producciones» en el menú | Entra a Producciones |
| Producciones | ¿Entiende cómo trabajamos? | Qué hace falta para presupuestar, en vocabulario del oficio | «Pedir presupuesto» |
| Pedido, en la misma página | ¿Cuánto me va a llevar? | Una sola página, cinco respuestas obligatorias, «pegá el brief» | Lo completa |
| Final | ¿Llegó? ¿Lo puedo mostrar? | La verdad: si se recibió o falta mandarlo, con los datos a la vista | Lo reenvía a su equipo |

### Cómo elige cada una, sin portal
- **No hay pantalla de «¿sos clienta o marca?».** Obliga a clasificarse antes de ver nada, y hay quien es las dos cosas: una creadora contrata para ella y para una campaña ([NN/g](https://www.nngroup.com/articles/audience-based-navigation/), [GOV.UK](https://insidegovuk.blog.gov.uk/2014/07/18/hey-you-there-the-trouble-with-audience-based-navigation/)).
- **Decide el trabajo.** Cada uno guarda si es de clienta o de producción, y eso define botón, mensaje y destino. Sin marcar, vale «clienta».
- **Decide la tarea, no el rol.** El menú nombra lo que la persona vino a buscar («Maquillaje», «Producciones»), nunca quién es.
- **Inicio tiene las dos entradas**, después de los trabajos y cada una en su pantalla: servicios y producciones. En el resto hay un cruce en texto, debajo de la acción: «¿Es para una producción? Pedí presupuesto» o «¿Es para vos? Consultá por WhatsApp».

## 3 · Acción principal por página

Una por pantalla. En el celular, una barra fija repite la de la página cuando no hay ningún contacto a la vista; se oculta sobre el formulario, el visor de fotos y el menú.

| Página | Acción principal | Va a | En texto, debajo |
|---|---|---|---|
| Inicio, primera pantalla | «Ver trabajos» | Portfolio | «Consultar por WhatsApp» |
| Inicio, bloque de servicios y barra | «Consultar por WhatsApp» | WhatsApp | «¿Es para una producción? Pedí presupuesto» |
| Inicio, bloque de producciones | «Pedir presupuesto» | Producciones | — |
| Portfolio | La foto es el botón | Trabajo | En la barra, «Consultar por WhatsApp» |
| Trabajo de clienta | «Consultar por un look así» | WhatsApp | «Ver otro trabajo» |
| Trabajo de producción | «Pedir presupuesto» | Pedido, con ese trabajo como referencia | «Ver otro trabajo» |
| Maquillaje | «Consultar por maquillaje» | WhatsApp | «Consultar por peinado» y «Consultar por cejas», cada una en su párrafo |
| Producciones | «Pedir presupuesto» | Pedido, en la misma página | «¿Es para esta semana? Escribile por WhatsApp», y su email cuando diga cuál: las siete agencias que relevó Competencia contratan por mail |
| Sobre Jenny | «Consultar por WhatsApp» | WhatsApp | «¿Es para una producción? Pedí presupuesto» |
| Contacto | «Abrir WhatsApp con mi consulta» | WhatsApp | «Escribirle directo» y «¿Es para una producción? Pedí presupuesto» |

- **WhatsApp sí:** Maquillaje, trabajos de clienta, Sobre Jenny, Contacto, cierre de Inicio y pie. **WhatsApp no:** como botón principal de la primera pantalla de Inicio ni de Producciones, donde baja el nivel percibido **[Inferencia]**; dentro del visor; como burbuja que late o cartel automático; ni su verde como color de marca.
- **Cómo:** un enlace `https://wa.me/…` real en el HTML, sin acortadores, que abre en el mismo toque y anda sin JavaScript. Dentro del navegador de Instagram el salto [puede fallar](https://www.airbridge.io/en/blog/deep-link-opened-in-social-app-browser-what-breaks), aunque un proveedor lo da por [resuelto](https://help.chatarmin.com/en/articles/211412-instagram-whatsapp-link-not-working): se prueba en teléfonos reales. Un pedido nunca sale por `mailto:`, que ahí falla.

## 4 · Mensajes de WhatsApp

Funcionan si se envían tal cual: sin corchetes, huecos ni frases a medias, y terminan en una pregunta. La referencia va al final y es el nombre de la página, escrita en el HTML: Jenny sabe de dónde vino sin abrir nada. **Cuando hay base** se le suma, en el toque, un código de seis caracteres que une el mensaje con la campaña que lo trajo: `(web: maquillaje · K7QF4M)`. Sin base no hay código ni cookie. Los nombres de los ejemplos son ficticios.

| Contexto | Mensaje |
|---|---|
| Inicio, Portfolio, Sobre Jenny, pie | Hola Jenny, estuve viendo tus trabajos en la web y quiero consultarte por un maquillaje. ¿Qué necesitás saber? (web: inicio) |
| Maquillaje | Hola Jenny, quiero maquillarme para un evento y encontré tu web. ¿Cómo trabajás y cuánto sale? (web: maquillaje) |
| Peinado | Hola Jenny, te consulto por un peinado. ¿Lo hacés solo o va junto con el maquillaje? (web: peinado) |
| Cejas | Hola Jenny, te consulto por mis cejas. ¿Qué hacés y cómo se pide un turno? (web: cejas) |
| Un trabajo | Hola Jenny, vi «Lila metalizado» en tu web y me gustaría un maquillaje en esa línea. ¿Qué necesitás saber? (web: sombra-lila-metalizada) |
| Producción para esta semana | Hola Jenny, estoy armando una producción para esta semana y necesito maquillaje. ¿Tenés algún día libre? Te paso fecha, lugar y cantidad de personas. (web: producciones) |
| Consulta completa | Hola Jenny, soy Carla. Te consulto por maquillaje y peinado para el sábado 20 de marzo, en Belgrano. Tengo que estar lista a las 19. ¿Podés ese día? (web: contacto) |
| Consulta sin marcar nada | Hola Jenny, vengo de tu web. Te quiero hacer una consulta. ¿Cómo trabajás y cuánto sale? (web: contacto) |
| Aviso de un pedido guardado en la base | Hola Jenny, soy Lucía, de Estudio Ejemplo. Te mandé desde la web un pedido para una campaña: jueves 8 de abril, en Palermo, 3 personas, maquillaje y peinado. ¿Lo pudiste ver? (web: pedido K7QF4M) |
| Pedido entero, si lo manda la persona | Hola Jenny, soy Lucía, de Estudio Ejemplo. Estoy armando una campaña: jueves 8 de abril, en Palermo, 3 personas, maquillaje y peinado, jornada (8 h). Citación 7:00, dos looks por modelo. ¿Podés? (web: producciones) |

## 5 · Los dos formularios

**Reglas comunes.** Etiqueta visible arriba y ayuda debajo, nunca dentro del campo. Se marca lo obligatorio. «Todavía no sé» es una respuesta válida ([GOV.UK](https://design-system.service.gov.uk/patterns/question-pages)). El error va junto al campo, el foco va al primero y nada de lo escrito se pierde. Campo trampa y límite de envíos, sin captcha: lo sospechoso se marca, no frena a nadie. No se pide DNI, CUIT, dirección, presupuesto, datos de salud ni adjuntos. Sin JavaScript quedan los enlaces de WhatsApp, y ningún dato puede terminar en la dirección de la página.

### 5.1 Consulta, en Contacto
Ningún campo es obligatorio: lo que queda vacío no aparece en el mensaje, y el sitio no decide por la persona.

| Etiqueta | Ayuda | Ejemplo | Validación y aviso |
|---|---|---|---|
| ¿Qué necesitás? | Podés marcar más de una, o ninguna si todavía no sabés. | Maquillaje · Peinado · Cejas | Viene marcada si llega desde un servicio. Sin marcar, el mensaje dice «Te quiero hacer una consulta» |
| ¿Para cuándo? | Si todavía no hay fecha, dejalo vacío. | 20/03/2027 | «Esa fecha ya pasó. Revisá el día y el año.» Avisa, no frena |
| ¿En qué zona sería? | Barrio o localidad, sin la dirección. | Belgrano | Hasta 80 letras |
| ¿Algo más? | A qué hora tiene que estar terminado, cuántas personas son o una referencia que te guste. | Tengo que estar lista a las 19 | Hasta 500 letras |
| Tu nombre | — | Carla | Hasta 60 letras |

Botón: «Abrir WhatsApp con mi consulta». Debajo: «Se abre el chat con el mensaje escrito. Lo podés cambiar antes de enviarlo.»

### 5.2 Pedido de presupuesto, en Producciones
Tres grupos en una sola página, con opciones para tocar en lugar de listas desplegables: lo mínimo son tres toques y dos textos. Si llega desde un trabajo, aparece «Referencia: Lila metalizado», que se puede quitar. Pide lo que el oficio usa para cotizar ([maquilladora comercial](https://brittanybrownbeauty.com/what-to-expect-when-booking-commercial-makeup-for-a-production/), [plantilla de pedido](https://paperform.co/templates/makeup-for-photoshoot-booking-form/)). La media jornada de 4 horas y la jornada de 8 son las que publica un [estudio de Buenos Aires](https://estudiodefotografia.com.ar/precios-estudio-de-fotografia).

| Etiqueta | Ayuda | Obligatorio | Ejemplo | Validación y texto de error |
|---|---|---|---|---|
| **La producción** · Tipo de producción | — | Sí | Sesión de fotos · Editorial · Campaña · Lookbook o catálogo · Video o publicidad · Contenido para redes · Desfile · Evento · Otro | «Elegí el tipo de producción. Si no está en la lista, marcá Otro.» |
| ¿Qué necesitás? | Si del pelo se ocupa otra persona, no lo marques. | Sí | Maquillaje · Peinado · Cejas · Retoques durante la jornada | «Marcá al menos un servicio.» |
| ¿Cuántas personas se preparan? | Modelos, talentos o invitados. Un número aproximado sirve. | No | 3 | «Escribí un número entre 1 y 500.» |
| **Cuándo y dónde** · Fecha | Si son varios días, poné el primero. | Sí, o «Todavía no está definida» | 08/04/2027 | «Elegí la fecha o marcá Todavía no está definida.» «Esa fecha ya pasó. Revisá el día y el año.» |
| Duración estimada | Desde que empieza el maquillaje. | No | Media jornada (4 h) · Jornada (8 h) · Más de un día · Todavía no sé | Arranca en «Todavía no sé»: no da error |
| Ubicación | Estudio, locación o barrio. | No | Estudio en Palermo | «Con el estudio o el barrio alcanza: hasta 120 letras.» |
| **Por dónde te responde** · Tu nombre | — | Sí | Lucía | «Escribí tu nombre.» |
| Marca, estudio o medio | Si es un proyecto propio, dejalo vacío. | No | Estudio Ejemplo | «Hasta 100 letras.» |
| Email · WhatsApp (dos campos) | — | Sí, uno de los dos | nombre@ejemplo.com · 11 2233-4455 | «Dejá un email o un WhatsApp para que Jenny te pueda responder.» «Al email le falta una parte: tiene que quedar como nombre@ejemplo.com.» «Revisá el número, con código de área: 11 2233-4455.» |
| Información adicional | Idea, referencias, hora de citación, cambios de look, uso de las imágenes. Si ya tenés el brief, pegalo acá y completá solo lo obligatorio. | No | Citación 7:00, dos looks por modelo. Referencias: enlace | «Quedó muy largo: hasta 2.000 letras. Si el brief es más extenso, pegá un enlace.» |

### 5.3 A dónde llega y qué se muestra después

| Destino del pedido | Cuándo | Qué se guarda | Botón y ayuda | Al terminar |
|---|---|---|---|---|
| **Base** | Con el panel prendido | Todo el pedido, el origen y el trabajo de referencia. A Jenny le llega un aviso sin datos personales | «Enviar pedido» · «Le llega a Jenny. Usa estos datos solo para responderte.» | **Recibimos tu pedido.** Es el K7QF4M. Jenny te responde a nombre@ejemplo.com. Hasta que ella te diga que sí, la fecha sigue libre. (Resumen) · «Avisarle también por WhatsApp» |
| **Formularios de Netlify** | Sin base, y solo si un pedido de prueba llegó | El pedido, en Netlify, que avisa por mail | Los mismos | Lo mismo, sin número de pedido |
| **Mensaje armado** | Sin ninguno de los dos | Nada | «Armar el pedido» · «Se arma el mensaje con todos los datos y lo mandás vos.» | **Tu pedido está escrito. Falta mandarlo.** (El mensaje entero) · «Mandarlo por WhatsApp» · «Copiar el mensaje». Nunca dice «recibimos» |

- **Con número cargado, la consulta de clienta es un mensaje:** el sitio no guarda nada de lo que escribió. Con base, anota que alguien abrió el chat, desde qué página, el origen y el código. Al volver ve **«Falta un paso: enviarlo.** El mensaje quedó escrito en el chat con Jenny. Si no se abrió, probá de nuevo o copialo.»
- **Si falla un envío:** «No pudimos enviarlo. Lo que escribiste sigue acá: probá de nuevo o mandalo por WhatsApp.»

### 5.4 Si no hay número cargado
- **Uno de relleno vale lo mismo que ninguno:** se acepta `549` más diez cifras. Sin número no aparece ningún botón de WhatsApp, ni apagado.
- **Con base o Netlify,** la consulta suma dos obligatorios, el nombre y «¿Por dónde te responde Jenny?» (WhatsApp, email o Instagram), el botón dice «Dejar mi consulta» y termina en «Recibimos tu consulta.».
- **Sin ninguno,** «Armar mi mensaje» lo deja listo para copiar y abre su Instagram, porque Meta [no documenta](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/features/ig-me-links) ningún texto prearmado para esos enlaces. Y sin número, base ni Netlify, el sitio no se publica: la compilación se corta sola.
- **En las cuatro propuestas,** el botón abre una hoja «Así le llega a Jenny» con el mensaje. Ningún enlace a un número falso.

## 6 · Confianza sin inventar

| Se puede usar | Se le pide a Jenny | Prohibido |
|---|---|---|
| En público, solo fotos con los dos permisos por escrito: el de quien aparece y el de quien la sacó. En las propuestas, siete trabajos | De tres a cinco testimonios pedidos por escrito: nombre como quiera figurar, tipo de trabajo y mes | Urgencia: «agenda abierta», «últimos lugares», «turnos disponibles» |
| Qué hizo Jenny y qué hizo otra persona, a medida que se verifique. Aclarar que el pelo es ajeno suma: a quien contrata le aconsejan [preguntarlo](https://phairisluxury.com/makeup-ideas/editorial-makeup-artist-palm-beach/) | Marcas y medios, con constancia y permiso | Cifras: trabajos, clientas, años, puntaje, seguidoras |
| F09, una mano maquillando, sin decir de quién es | Retrato suyo y fotos del proceso | Comentarios de Instagram como testimonios; «Confían en mí» |
| Qué pasa después de escribir y de qué depende el valor | En cuánto contesta y si factura | «Sin compromiso», «al instante», «premium»; cualquier promesa en su nombre |

## 7 · Precio y disponibilidad

Mientras Jenny no defina, se dice de qué depende y nada más: sin calendario, sin plazo de respuesta y sin «precio a consultar» a secas.

- **Servicios:** «Depende de lo que necesites, de la fecha y del lugar.»
- **Producciones:** «Depende de la cantidad de personas, la duración y el lugar.»
- **Toda consulta:** «Hasta que ella te diga que sí, la fecha sigue libre.»

**Callarse no es neutral.** Quien no ve ningún valor puede entender que [no lo va a poder pagar](https://www.nngroup.com/articles/show-price/). **Recomiendo** un «desde» en maquillaje, con fecha de vigencia, si Jenny lo quiere mostrar: el campo ya existe. La [Resolución 4/2025](https://www.boletinoficial.gob.ar/detalleAviso/primera/319787/20250117) regula cómo se exhiben los precios al consumidor; no encontramos que obligue a una web que no los muestra, y lo tiene que confirmar quien la asesore.

## 8 · Crecer en Instagram sin regalar la visita

| Sí | No |
|---|---|
| Después de consultar, en los dos recorridos: «Mientras tanto, lo último está en @jennyrojas.makeup» | Primera pantalla, cabecera, menú, Maquillaje, Producciones y formularios |
| Al final del trabajo, después del botón: «Ver la publicación», la de Jenny antes que la de otra cuenta | Antes de la foto o del botón de consulta |
| Al final de Portfolio y de Sobre Jenny, en texto; y uno en el pie | Mosaico de fotos que salen del sitio, ventana de «seguime», contador de seguidoras |

**De Instagram a la web.** La bio admite cinco enlaces, pero [solo el primero se ve sin otro toque](https://www.socialmediaexaminer.com/the-right-way-to-drive-results-with-your-instagram-bio-links/): «Consultas» (Contacto), «Producciones» y «Portfolio», en ese orden. En una historia, el enlace va al trabajo y no a Inicio. Que los íconos de redes bajen las consultas es opinión de agencias, no un dato. Sumar seguidoras y recibir consultas no pesan lo mismo: quien se va a Instagram sin escribir es una visita perdida.

## 9 · Rúbrica para las cuatro propuestas

En el proyecto de Ana, las cinco terminaron entre 90 y 92,5 (`anamakeup/docs/entregables/evaluacion.md`): la cuenta no separó nada. Esta lo corrige con condiciones de entrada, niveles descritos y elección forzada.

**Condiciones de entrada.** Si falla una, no se puntúa hasta corregirla: (1) nada inventado, sin verificar ni urgente; F01, F08 y F11 no aparecen; (2) cada sesión cuenta como un trabajo; (3) sin JavaScript se ven titular, fotos y contacto; (4) contraste 4,5:1, uso completo con teclado y botones principales de 44 px o más; (5) mismos campos, errores y mensajes en las cuatro.

| Criterio | Peso | Dónde se mira | 1 | 2 | 3 | 4 |
|---|---:|---|---|---|---|---|
| Portfolio | 20 | Portfolio y dos trabajos, a 360 y a 1440 px | Grilla pareja, sin créditos | Ordenado, con fotos grandes y créditos | Cada trabajo tiene apertura, detalle y créditos por rol | Un trabajo lleva al otro, y los siete parecen selección y no escasez |
| Impacto visual | 15 | Primera pantalla de Inicio, Portfolio y Producciones, cinco segundos cada una | Podría ser cualquier salón | Prolijo y olvidable | Con la pantalla cerrada, se recuerda una imagen | Se cuenta en una frase que habla del trabajo de Jenny, no del efecto |
| Identidad | 15 | Con el nombre tapado, al lado de las otras tres, de Ana y del sitio actual | Se confunde con otra | Se reconoce en la portada | Se reconoce en todas las páginas | Se reconoce hasta en el formulario, sin un solo cliché del rubro |
| Claridad para los dos públicos | 12 | Dos encargos, hechos por alguien que no la vio: «hacerte las cejas» y «una campaña con tres modelos» | Se pierde en uno, o tiene que decir quién es | Llega con dudas | Llega sin vueltas | Llega en dos toques, y Producciones habla el idioma del oficio |
| Contacto | 12 | Cinco páginas y los dos envíos, a 360×640 | Páginas sin salida, o un botón que tapa fotos | Se llega desde todas, siempre igual | La acción cambia con la página y no tapa nada | Además, formulario y confirmación están tan cuidados como el portfolio |
| Celular | 10 | Inicio, un trabajo y Producciones, a 360×640, con el pulgar | Algo se corta o no se lee | Se usa bien, pero es el escritorio achicado | Las tres muestran un trabajo en la primera pantalla | Recortes, orden y ritmo pensados para el celular |
| Crecer con contenido real | 8 | Carga de prueba: 30 trabajos, uno con una foto y otro con doce, títulos largos, un crédito faltante, una categoría vacía | Se rompe o deja huecos | Aguanta, pero se vuelve monótona | Se ordena sola con mucho y con poco | Mejora con más material, sin elegir recortes a mano |
| Accesibilidad | 4 | Lector de pantalla y movimiento reducido | Solo cumple la entrada | El orden de lectura tiene sentido | Errores y estados se anuncian | El portfolio se entiende sin ver las fotos |
| Rendimiento | 4 | Foto principal en celular simulado, la misma prueba que hoy da 7,0 s | Más de 4 s | Hasta 4 s | Hasta 2,5 s | Hasta 1,8 s, sin compresión a la vista |

- **Cuenta:** peso × nivel ÷ 4, sin niveles intermedios; 0 es que no existe o falla. Un 3 en Portfolio son 15 puntos. Los puntajes de la primera ronda no se pisan al corregir: se publican los dos.
- **Quiénes:** dos personas por criterio, por separado; nadie puntúa lo que construyó. Un nivel de diferencia se promedia; dos se discuten sobre la pantalla y se escribe la razón.
- **Elección forzada:** en Portfolio, Impacto e Identidad primero se ordenan las cuatro y después se ponen niveles, con un solo 4 por criterio.
- **Lectura:** menos de 5 puntos es empate, porque eso mueve un solo escalón de Portfolio, y en el empate elige Jenny. Un 1 en Portfolio, Claridad o Contacto descarta, sume lo que sume.

## 10 · Qué se mide y qué prueba haría primero

Cuatro estados que no se mezclan: **WhatsApp abierto** (un toque, no una consulta), **mensaje recibido** (lo sabe Jenny), **pedido recibido** (lo confirma la base o Netlify) y **trabajo confirmado** (lo marca Jenny). No se cuentan visitas, así que no hay porcentajes por visita.

- **Sin base** el sitio no mide nada: Jenny cuenta por semana los mensajes que traen «(web: …)» y de qué página vienen.
- **Con base** se anotan los contactos que alguien abre y los pedidos, con página y origen, sin datos personales ni terceros. Se miran dos relaciones: mensajes recibidos sobre WhatsApp abiertos, y presupuestos sobre mensajes recibidos.

| Orden | Prueba | Hipótesis | Se cae si | Entonces |
|---|---|---|---|---|
| 1 | Salto a WhatsApp, apenas haya número: iPhone y Android, navegador común y el de Instagram, más una computadora | El chat se abre con el texto escrito en los cinco casos | Falla uno | Ahí se muestran también el número y «Copiar el mensaje» |
| 2 | Quién es Jenny: cinco personas ven la portada diez segundos | Nadie señala a la modelo | La señala una | Se cambia la portada |
| 3 | Sin portal, sobre las propuestas: cinco clientas y cinco personas de producciones | Al menos ocho de diez llegan a su contacto en 30 segundos, sin ayuda | Llegan siete o menos | Las dos entradas suben a la primera pantalla de Inicio |
| 4 | El trabajo como punto de partida, con base | Lo que llega desde un trabajo termina en presupuesto más seguido que lo de un botón general | Con 40 recibidas, no hay diferencia a favor | Se simplifican los mensajes |
| 5 | Precio a la vista en Maquillaje | Los mensajes «(web: maquillaje)» por semana no bajan | Bajan más de un tercio en ocho semanas | Se vuelve a «depende de» |

La 4 y la 5 son indicios, no estadística: con este volumen se cambia una cosa por vez. Lo que falta de Jenny está en [`para-jenny.md`](../para-jenny.md).

## Lo que discuto

1. **El arreglo urgente vale más que el rediseño, y todavía no está en línea.** Está en `main` y se puede [publicar a mano](../tecnica/publicacion.md#cómo-quedó-main): los botones pasan a su Instagram hasta tener el número. Cada día de espera es otro día sin consultas.
2. **«Ver trabajos» primero quedó sin prueba.** Lo sostengo por criterio, no por datos. Si un día se cuentan visitas, es lo primero que mediría.
3. **Producciones no debería salir con el mensaje armado.** Sirve de red, pero el pedido se pierde si la persona no lo manda. Antes de publicarla activaría los formularios de Netlify. Y de los siete trabajos, uno solo está marcado para producciones: es el hueco más urgente del portfolio.
4. **«Contacto optimizado» no es una estética.** Si queda solo en la dirección D, D gana por el formulario: va igual en las cuatro.
5. **Con Competencia, «dos entradas desde la portada».** Dos entradas, sí; antes de ver un trabajo, no. Lo primero que las dos necesitan saber es lo mismo: si es buena. Cambio si la prueba 3 falla.
6. **El calendario, ni apagado.** Vacío resta, y lleno cuenta la vida de Jenny.
7. **Contra mi propio informe:** no hablé con ninguna clienta ni con una productora. Lo más barato para corregirme es que Jenny les pregunte a cinco personas que ya la contrataron cómo la encontraron y qué las hizo dudar.
