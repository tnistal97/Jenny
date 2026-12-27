# Conversión: cómo el sitio de Jenny trae consultas

Optimización de conversiones · 27/12/2026 · Propuesta para el debate. Lo marcado `[A confirmar con Jenny]` no aparece en el sitio, y todo texto que hable por ella necesita su visto bueno. Las fuentes externas se leyeron en el buscador, sin abrir la página: orientan, no prueban. **[Inferencia]** es criterio mío.

## En diez líneas

1. **Hoy no puede llegar ningún WhatsApp:** los seis enlaces de Inicio van a un número de relleno. Tampoco hay formulario: está escrito, pero ninguna página lo muestra desde el 25/06/2026.
2. Poner el número no alcanza. En un celular lento el botón tarda 6,6 segundos en verse, después hay ocho pantallas sin contacto, y «Producciones» es una palabra sin página.
3. **El punto de partida es el trabajo, no la fecha.** Cada proyecto sabe si su botón consulta o pide presupuesto; nadie declara quién es al entrar.
4. Dos destinos y nada más: **WhatsApp** para la clienta, **pedido guardado en el servidor** para la producción.
5. Inicio y Portfolio invitan a mirar. El resto invita a consultar, con una sola acción por pantalla.
6. La consulta de clienta tiene un dato obligatorio. El pedido de producción trae los ocho que pidió Tomás, con cinco respuestas obligatorias, y acepta un brief pegado.
7. Nunca se dice «enviado» si falta un paso, ni «reserva» si es una consulta.
8. Sin número cargado no hay botón muerto: el mismo formulario pregunta por dónde responder y guarda la consulta.
9. A Instagram se invita después de consultar. Hoy Inicio tiene diez salidas a Instagram y seis a WhatsApp.
10. La rúbrica pone 50 de 100 puntos en portfolio, impacto e identidad. La honestidad no suma puntos: es condición para que se evalúe.

## 1 · Por qué hoy no llega ninguna consulta

Medido en la compilación local del commit `177a4a7`, en un celular de 360×640; el sitio publicado no se pudo abrir. Hoy solo pueden funcionar el mensaje directo de Instagram y, si la dirección es correcta, el email del pie.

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
Llega sobre todo desde Instagram y en el celular **[Inferencia]**: ya vio los trabajos y entra para saber cómo sigue. En Argentina, entre siete y ocho de cada diez personas prefieren WhatsApp para hablar con un negocio, según estudios encargados por Meta ([Forbes](https://www.forbesargentina.com/negocios/la-nueva-guerra-meta-google-imperio-whatsapp-plan-reconfigurar-tradicional-modelo-comercio-digital-n92042) y el que cita Competencia).

| Pantalla | Su duda | Qué la resuelve | Qué hace |
|---|---|---|---|
| Bio de Instagram | ¿Cómo le consulto? | El primer enlace se llama «Consultas» | Entra a Contacto |
| Inicio | ¿Es el estilo que busco? ¿Dónde está? | Un trabajo grande; nombre, oficio y ciudad en una línea | «Ver trabajos» |
| Portfolio | ¿Hace algo para alguien como yo? | Trabajos distintos entre sí, nombrados por lo que se ve | Abre uno |
| Proyecto | ¿Me puede hacer algo así? | Qué se hizo y qué parte es de Jenny | «Consultar por un look así» |
| Servicio | ¿Qué incluye, dónde es, cuánto sale? | Las tres respuestas, antes del botón | «Consultar por cejas» |
| Contacto | ¿Qué le escribo? | Marca lo que necesita y el mensaje se arma solo | «Abrir WhatsApp con mi consulta» |
| Al volver | ¿Le llegó? | «Falta un paso: enviarlo» | Lo envía |

### Quien arma una producción
Llega por un crédito, por alguien del equipo o por Google, y muchas veces no decide sola **[Inferencia]**: necesita algo que pueda reenviar.

| Pantalla | Su duda | Qué la resuelve | Qué hace |
|---|---|---|---|
| Proyecto, por un enlace reenviado | ¿Quién hizo este maquillaje? | Vista previa con la foto; créditos por rol | Mira otro trabajo |
| Inicio | ¿Tiene el nivel? | F03 entre las primeras tres fotos; «Producciones» en el menú | Entra a Producciones |
| Producciones, arriba | ¿Es una foto suelta o hay variedad? | Solo trabajos de ese tipo, con sus créditos | Sigue bajando |
| Producciones, al medio | ¿Entiende cómo trabajamos? | Qué necesita para presupuestar, en vocabulario del oficio | «Pedir presupuesto» |
| Formulario, en la misma página | ¿Cuánto me va a llevar? | Una sola página, cinco respuestas obligatorias, «pegá el brief» | «Enviar pedido» |
| Pedido recibido | ¿Llegó? ¿Lo puedo mostrar? | Número de pedido y resumen para copiar | Lo reenvía a su equipo |

### Cómo elige cada una, sin portal
- **No hay pantalla de «¿sos clienta o marca?».** Obliga a clasificarse antes de ver nada, y hay quien es las dos cosas: una creadora contrata para ella y para una campaña ([NN/g](https://www.nngroup.com/articles/audience-based-navigation/), [GOV.UK](https://insidegovuk.blog.gov.uk/2014/07/18/hey-you-there-the-trouble-with-audience-based-navigation/)).
- **Decide el trabajo.** Cada proyecto lleva en el panel un dato, «clienta» o «producción», que define botón, texto, mensaje y destino. Sin marcar, vale «clienta».
- **Decide la tarea, no el rol.** El menú nombra lo que la persona vino a buscar («Producciones», «Maquillaje», «Cejas»), nunca quién es («Marcas», «Clientas»).
- **Inicio tiene las dos entradas**, después de los trabajos y cada una en su pantalla: servicios y producciones. En el resto hay un cruce en texto, debajo de la acción: «¿Es para una producción? Pedí presupuesto» o «¿Es para vos? Consultá por WhatsApp».

## 3 · Acción principal por página

Una por pantalla. En el celular, una barra fija repite la de la página cuando el botón no está a la vista; se oculta sobre el formulario, el visor de fotos y el menú.

| Página | Acción principal | Va a | En texto, debajo |
|---|---|---|---|
| Inicio, primera pantalla | «Ver trabajos» | Portfolio | «Consultar por WhatsApp» |
| Inicio, bloque de servicios y barra | «Consultar por WhatsApp» | WhatsApp | «¿Es para una producción? Pedí presupuesto» |
| Inicio, bloque de producciones | «Pedir presupuesto» | Producciones | — |
| Portfolio | La foto es el botón | Proyecto | En la barra, «Consultar por WhatsApp»; en una categoría de producciones, «Pedir presupuesto» |
| Proyecto de clienta | «Consultar por un look así» | WhatsApp | «Ver otro trabajo» |
| Proyecto de producción | «Pedir presupuesto» | Formulario, con ese trabajo como referencia | «Ver otro trabajo» |
| Servicios | «Consultar por maquillaje», «Consultar por peinado», «Consultar por cejas» | WhatsApp | «Prefiero completar los datos» (Contacto) |
| Producciones | «Pedir presupuesto» | Formulario en la misma página | «¿Es para esta semana? Escribile por WhatsApp» y su email, cuando lo confirme: las siete agencias que relevó Competencia contratan por mail |
| Sobre Jenny | «Consultar por WhatsApp» | WhatsApp | «¿Es para una producción? Pedí presupuesto» |
| Contacto | «Abrir WhatsApp con mi consulta» | WhatsApp | «Escribirle directo» y «¿Es para una producción? Pedí presupuesto» |

- **WhatsApp sí:** servicios, proyectos de clienta, Sobre Jenny, Contacto, cierre de Inicio y pie. **WhatsApp no:** como botón principal de la primera pantalla de Inicio ni de Producciones, donde baja el nivel percibido **[Inferencia, prueba 3]**; dentro del visor; como burbuja que late o cartel automático; ni su verde como color de marca.
- **Cómo:** un enlace `https://wa.me/…` real en el HTML, sin acortadores ni redirecciones, que anda sin JavaScript. Dentro del navegador de Instagram el salto [puede fallar](https://www.airbridge.io/en/blog/deep-link-opened-in-social-app-browser-what-breaks), aunque un proveedor lo da por [resuelto](https://help.chatarmin.com/en/articles/211412-instagram-whatsapp-link-not-working): se prueba en teléfonos reales.

## 4 · Mensajes de WhatsApp

Funcionan si se envían tal cual: sin corchetes, huecos ni frases a medias (los dos que se arman solos se probaron en 296 combinaciones). Terminan en una pregunta concreta. La referencia va al final y empieza con el nombre de la página, legible y escrito en el HTML. Con JavaScript se le suma, en el toque, el código de seis caracteres de la base nueva: `(web: cejas · K7QF2M)`. Así Jenny sabe de dónde vino sin abrir el panel, y el panel sabe qué campaña la trajo. Los nombres de los ejemplos son ficticios.

| Contexto | Mensaje |
|---|---|
| Inicio, Portfolio, Sobre Jenny, pie | Hola Jenny, estuve viendo tus trabajos en la web y quiero consultarte por un maquillaje. ¿Qué necesitás saber? (web: inicio) |
| Maquillaje | Hola Jenny, quiero maquillarme para un evento y encontré tu web. ¿Cómo trabajás y cuánto sale? (web: maquillaje) |
| Peinado | Hola Jenny, te consulto por un peinado. ¿Lo hacés solo o va junto con el maquillaje? (web: peinado) |
| Cejas | Hola Jenny, quiero hacerme las cejas. ¿Qué días atendés y cuánto sale? (web: cejas) |
| Proyecto | Hola Jenny, vi «Sombra lila metalizada» en tu web y me gustaría un maquillaje en esa línea. ¿Qué necesitás saber? (web: sombra-lila-metalizada) |
| Producción para esta semana | Hola Jenny, estoy armando una producción para esta semana y necesito maquillaje. ¿Tenés algún día libre? Te paso fecha, lugar y cantidad de personas. (web: producciones) |
| Formulario de clienta, completo | Hola Jenny, soy Carla. Te consulto por maquillaje y peinado para el sábado 20 de marzo, en Belgrano. Tengo que estar lista a las 19. ¿Podés ese día? (web: contacto · K7QF2M) |
| Formulario de clienta, lo mínimo | Hola Jenny, vengo de tu web. Te consulto por cejas. ¿Cómo trabajás y cuánto sale? (web: contacto · K7QF2M) |
| Después del pedido de producción | Hola Jenny, soy Lucía, de Estudio Ejemplo. Te mandé desde la web un pedido para una campaña: jueves 8 de abril, en Palermo, 3 personas, maquillaje y peinado. ¿Lo pudiste ver? (web: pedido K7QF2M) |
| Respuesta guardada de Jenny, para pedir todo junto | ¡Hola! Gracias por escribirme. Contame la fecha, la hora a la que tenés que estar lista y el barrio, y te digo si puedo y cuánto sale. `[A confirmar con Jenny: el texto y si usa WhatsApp Business]` |

## 5 · Los dos formularios

**Reglas comunes.** Etiqueta visible arriba y ayuda debajo, nunca dentro del campo. Cada uno dice «obligatorio» u «opcional» ([Baymard](https://baymard.com/blog/required-optional-form-fields)). «Todavía no sé» es una respuesta válida ([GOV.UK](https://design-system.service.gov.uk/patterns/question-pages)). El error va junto al campo, el foco va al primero y nada de lo escrito se pierde. Funcionan sin JavaScript: la página siguiente trae el mensaje armado. Campo trampa y límite de envíos, sin captcha: lo sospechoso se marca, no frena a nadie. No se pide DNI, CUIT, dirección, presupuesto, datos de salud ni adjuntos.

### 5.1 Consulta, en Contacto

| Etiqueta | Ayuda | Obligatorio | Ejemplo | Validación y texto de error |
|---|---|---|---|---|
| ¿Qué necesitás? | Podés marcar más de una. | Sí | Maquillaje · Peinado · Cejas · Todavía no sé | Una o más; viene marcada desde el servicio. «Marcá una opción para armar el mensaje. Si no lo tenés claro, elegí Todavía no sé.» |
| ¿Para cuándo? | Si todavía no hay fecha, dejalo vacío. | No | 20/03/2027 | De hoy a 24 meses. «Esa fecha ya pasó. Revisá el día y el año.» «Falta mucho para esa fecha. Revisá el año.» |
| ¿En qué zona sería? | Barrio o localidad, sin la dirección. | No | Belgrano | «Con el barrio alcanza: hasta 80 letras.» |
| ¿Algo más? | A qué hora tiene que estar terminado, cuántas personas son o una referencia que te guste. | No | Tengo que estar lista a las 19 | «Quedó largo para un mensaje: hasta 500 letras. El resto se lo contás en el chat.» |
| Tu nombre | — | No | Carla | «Hasta 60 letras.» |

Botón: «Abrir WhatsApp con mi consulta». Debajo: «Se abre el chat con el mensaje escrito. Lo podés cambiar antes de enviarlo.»

### 5.2 Pedido de presupuesto, en Producciones
Tres grupos en una sola página, sin pasos, con opciones para tocar en lugar de listas desplegables: lo mínimo son tres toques y dos textos. Si llega desde un proyecto, aparece «Referencia: Sombra lila metalizada», que se puede quitar. Pide lo que el oficio usa para cotizar: fecha, citación, lugar, cantidad de personas y tipo de producción ([maquilladora comercial](https://brittanybrownbeauty.com/what-to-expect-when-booking-commercial-makeup-for-a-production/), [plantilla de pedido](https://paperform.co/templates/makeup-for-photoshoot-booking-form/)). La media jornada de 4 horas y la jornada de 8 son las que publica un [estudio de Buenos Aires](https://estudiodefotografia.com.ar/precios-estudio-de-fotografia).

| Etiqueta | Ayuda | Obligatorio | Ejemplo | Validación y texto de error |
|---|---|---|---|---|
| **La producción** · Tipo de producción | — | Sí | Sesión de fotos · Editorial · Campaña · Lookbook o catálogo · Video o publicidad · Contenido para redes · Desfile · Evento · Otro (los de la base) | «Elegí el tipo de producción. Si no está en la lista, marcá Otro.» |
| ¿Qué necesitás? | Si del pelo se ocupa otra persona, no lo marques. | Sí | Maquillaje · Peinado · Cejas · Retoques durante la jornada | «Marcá al menos un servicio.» |
| ¿Cuántas personas se preparan? | Modelos, talentos o invitados. Un número aproximado sirve. | No | 3 | «Escribí un número entre 1 y 500.» |
| **Cuándo y dónde** · Fecha | Si son varios días, poné el primero. | Sí, o «Todavía no está definida» | 08/04/2027 | «Elegí la fecha o marcá Todavía no está definida.» «Esa fecha ya pasó. Revisá el día y el año.» |
| Duración estimada | Desde que empieza el maquillaje. | No | Media jornada (4 h) · Jornada (8 h) · Más de un día · Todavía no sé | Arranca en «Todavía no sé»: no da error |
| Ubicación | Estudio, locación o barrio. | No | Estudio en Palermo | «Con el estudio o el barrio alcanza: hasta 120 letras.» |
| **Por dónde te responde** · Tu nombre | — | Sí | Lucía | «Escribí tu nombre.» |
| Marca, estudio o medio | Si es un proyecto propio, dejalo vacío. | No | Estudio Ejemplo | «Hasta 100 letras.» |
| Email · WhatsApp (dos campos) | Con uno alcanza. | Sí, uno | nombre@ejemplo.com · 11 2233-4455 | «Dejá un email o un WhatsApp para que Jenny te pueda responder.» «Al email le falta una parte: tiene que quedar como nombre@ejemplo.com.» «Revisá el número, con código de área: 11 2233-4455.» |
| Información adicional | Idea, referencias, hora de citación, cambios de look, uso de las imágenes. Si ya tenés el brief, pegalo acá y completá solo lo obligatorio. | No | Citación 7:00, dos looks por modelo. Referencias: enlace | «Quedó muy largo: hasta 2.000 letras. Si el brief es más extenso, pegá un enlace.» |

Botón: «Enviar pedido». Debajo: «Le llega a Jenny con un número de pedido. La fecha queda tomada recién cuando ella te la confirme. Usa estos datos solo para responderte.», con enlace a Privacidad (lo revisa quien asesore en lo legal, Ley 25.326).

### 5.3 Qué queda en el servidor y qué viaja en el mensaje

| | Consulta de clienta | Pedido de producción |
|---|---|---|
| Servidor | Servicio, fecha, página, origen, código y hora. Sin nombre, zona ni comentario | Todo el pedido, página, origen, trabajo de referencia, código, hora y aviso de datos |
| Mensaje | Todo lo que escribió la persona | Opcional: nombre, marca, tipo, fecha, lugar, cantidad y servicios. Nunca email ni teléfono |
| Orden | WhatsApp se abre en el mismo toque; el registro va en paralelo y, si falla, no se nota | Primero se guarda; recién entonces se dice «recibimos» |
| Aviso a Jenny | El propio chat | Email sin datos personales en el asunto, y panel |
| Falta en `base/sitio` | `received_at`, para separar «abrió WhatsApp» de «me escribió», y el código en `site_events`, que ya pidió SEO | `retoques` en `brief`; y en cada proyecto, si su botón es de clienta o de producción |

### 5.4 Qué se muestra después

| Momento | Título y texto | Acción |
|---|---|---|
| Clienta, al volver de WhatsApp | **Falta un paso: enviarlo.** El mensaje quedó escrito en el chat con Jenny. Si no se abrió, probá de nuevo o copialo. | «Abrir WhatsApp» · en texto, «Copiar el mensaje» |
| Producción, guardado | **Recibimos tu pedido.** Es el K7QF2M. Jenny te responde a nombre@ejemplo.com. La fecha queda tomada recién cuando ella te la confirme. (Resumen) | «Avisarle también por WhatsApp» · en texto, «Copiar el resumen». No se manda copia por email: serviría para escribirle a un tercero |
| Producción, falla el envío | **No pudimos enviarlo.** Lo que escribiste sigue acá. Probá de nuevo o mandalo por WhatsApp. | «Probar de nuevo» · en texto, «Mandarlo por WhatsApp» |

### 5.5 Si no hay número cargado
- **El número se valida:** `549` más diez dígitos, sin siete iguales seguidos. El actual no pasa. Uno inválido vale lo mismo que ninguno.
- **No aparece ningún botón de WhatsApp, ni apagado.** La acción pasa a «Dejar mi consulta» y el formulario suma dos obligatorios: el nombre y «¿Por dónde te responde Jenny?» (WhatsApp, email o Instagram). Se guarda y dice «Recibimos tu consulta». Producciones no cambia: nunca dependió de WhatsApp.
- **Segunda salida:** «Escribirle por Instagram» (`ig.me/m/jennyrojas.makeup`) con «Copiar el mensaje» al lado, porque Meta [no documenta](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/features/ig-me-links) ningún texto prearmado para esos enlaces.
- **En las cuatro propuestas**, el botón abre una hoja «Así le llega a Jenny» con el mensaje y la nota «Falta el número». Ningún enlace a un número falso.

## 6 · Confianza sin inventar

| Se puede usar hoy | Se le pide a Jenny para después | Prohibido |
|---|---|---|
| Las diez fotos usables, cada sesión una sola vez | De tres a cinco testimonios pedidos por escrito: nombre como quiera figurar, tipo de trabajo y mes | Urgencia: «agenda abierta», «últimos lugares», «turnos disponibles» |
| Créditos por rol, a medida que se verifiquen. Decir que el peinado es de otra persona suma: a quien contrata le aconsejan [preguntarlo](https://phairisluxury.com/makeup-ideas/editorial-makeup-artist-palm-beach/) | Marcas y medios, con constancia y permiso | Cifras: trabajos, clientas, años, puntaje, seguidoras |
| F09, una mano maquillando, sin decir de quién es | Retrato suyo y fotos del proceso | Comentarios de Instagram como testimonios; «Confían en mí» |
| Qué pasa después de escribir y de qué depende el valor | Plazo de respuesta que pueda cumplir | «Sin compromiso», «al instante», «premium», «exclusiva» |

## 7 · Precio y disponibilidad

Mientras Jenny no defina, esto y nada más. Sin calendario ni «precio a consultar» a secas.

- **Servicios, «Cuánto sale»:** «Depende de lo que necesites, la fecha y el lugar. Mandale esos tres datos a Jenny y te pasa el valor.»
- **Producciones, «Cómo se presupuesta»:** «Según la cantidad de personas, la duración y el lugar. Con eso alcanza para empezar.»
- **En toda consulta:** «La fecha queda tomada recién cuando Jenny te la confirme.»

**Callarse no es neutral.** La [Resolución 4/2025](https://www.boletinoficial.gob.ar/detalleAviso/primera/319787/20250117) manda exhibir precios a quien ofrece bienes o servicios directamente al consumidor final. No pude leer el texto completo: no sé si alcanza a una web que no muestra valores, y no encontré excepción para lo que se presupuesta. Lo responde quien la asesore. Además, quien no ve ningún valor puede entender que [no lo va a poder pagar](https://www.nngroup.com/articles/show-price/). **Recomiendo** decidirlo antes de publicar: un «desde» en maquillaje y, si cejas es un servicio aparte, un valor cerrado ahí, los dos con fecha de vigencia. Producciones, por presupuesto.

## 8 · Crecer en Instagram sin regalar la visita

| Sí | No |
|---|---|
| Después de consultar, en los dos recorridos: «Mientras tanto, lo último está en @jennyrojas.makeup» | Primera pantalla, cabecera, menú, servicios, Producciones y formularios |
| Al final del proyecto, después del botón: «Ver la publicación», la de Jenny antes que la de otra cuenta | Antes de la foto o del botón de consulta |
| Al final de Portfolio y de Sobre Jenny, en texto; y uno en el pie | Mosaico de fotos que salen del sitio, ventana de «seguime», contador de seguidoras |

**De Instagram a la web.** La bio admite cinco enlaces, pero [solo el primero se ve sin otro toque](https://www.socialmediaexaminer.com/the-right-way-to-drive-results-with-your-instagram-bio-links/): «Consultas» (Contacto), «Producciones» y «Portfolio», en ese orden y con etiqueta de origen. En una historia, el enlace va al proyecto y no a Inicio. Que los íconos de redes bajen las consultas es opinión de agencias, no un dato: por eso se mide. Sumar seguidoras y recibir consultas no pesan lo mismo: quien se va a Instagram sin escribir es una visita perdida.

## 9 · Rúbrica para las cuatro propuestas

En el proyecto de Ana, las cinco terminaron entre 90 y 92,5 (`anamakeup/docs/entregables/evaluacion.md`): la cuenta no separó nada. Esta lo corrige con condiciones de entrada, niveles descritos y elección forzada.

**Condiciones de entrada.** Si falla una, no se puntúa hasta corregirla: (1) nada inventado, sin verificar ni urgente; F08 no aparece y F01 no es «Jenny»; (2) cada sesión cuenta como un trabajo; (3) sin JavaScript se ven titular, fotos y contacto; (4) contraste 4,5:1, uso completo con teclado y botones principales de 44 px o más; (5) mismos campos, errores y mensajes en las cuatro.

| Criterio | Peso | Dónde se mira | 1 | 2 | 3 | 4 |
|---|---:|---|---|---|---|---|
| Portfolio | 20 | Portfolio, una categoría y dos proyectos, a 360 y a 1440 px | Grilla pareja, sin créditos | Ordenado, con fotos grandes y créditos | Cada proyecto tiene apertura, detalle y créditos por rol | Un trabajo lleva al otro, y las diez fotos parecen selección y no escasez |
| Impacto visual | 15 | Primera pantalla de Inicio, Portfolio y Producciones, cinco segundos cada una | Podría ser cualquier salón | Prolijo y olvidable | Con la pantalla cerrada, se recuerda una imagen | Se cuenta en una frase que habla del trabajo de Jenny, no del efecto |
| Identidad | 15 | Con el nombre tapado, al lado de las otras tres, de Ana y del sitio actual | Se confunde con otra | Se reconoce en la portada | Se reconoce en todas las páginas | Se reconoce hasta en el formulario, sin un solo cliché del rubro |
| Claridad para los dos públicos | 12 | Dos encargos, hechos por alguien que no la vio: «hacerte las cejas» y «una campaña con tres modelos» | Se pierde en uno, o tiene que decir quién es | Llega con dudas | Llega sin vueltas | Llega en dos toques, y Producciones habla el idioma del oficio |
| Contacto | 12 | Cinco páginas y los dos envíos, a 360×640 | Páginas sin salida, o un botón que tapa fotos | Se llega desde todas, siempre igual | La acción cambia con la página y no tapa nada | Además, formulario y confirmación están tan cuidados como el portfolio |
| Celular | 10 | Inicio, un proyecto y Producciones, a 360×640, con el pulgar | Algo se corta o no se lee | Se usa bien, pero es el escritorio achicado | Las tres muestran un trabajo en la primera pantalla | Recortes, orden y ritmo pensados para el celular |
| Crecer con contenido real | 8 | Carga de prueba: 30 proyectos, uno con una foto y otro con doce, títulos largos, un crédito faltante, una categoría vacía | Se rompe o deja huecos | Aguanta, pero se vuelve monótona | Se ordena sola con mucho y con poco | Mejora con más material, sin elegir recortes a mano |
| Accesibilidad | 4 | Lector de pantalla y movimiento reducido | Solo cumple la entrada | El orden de lectura tiene sentido | Errores y estados se anuncian | El portfolio se entiende sin ver las fotos |
| Rendimiento | 4 | Foto principal en celular simulado, la misma prueba que hoy da 7,0 s | Más de 4 s | Hasta 4 s | Hasta 2,5 s | Hasta 1,8 s, sin compresión a la vista |

- **Cuenta:** peso × nivel ÷ 4, sin niveles intermedios; 0 es que no existe o falla. Un 3 en Portfolio son 15 puntos. Los puntajes de la primera ronda no se pisan al corregir: se publican los dos.
- **Quiénes:** dos personas por criterio, por separado; nadie puntúa lo que construyó. Un nivel de diferencia se promedia; dos se discuten sobre la pantalla y se escribe la razón.
- **Elección forzada:** en Portfolio, Impacto e Identidad primero se ordenan las cuatro y después se ponen niveles, con un solo 4 por criterio.
- **Lectura:** menos de 5 puntos es empate, porque eso mueve un solo escalón de Portfolio, y en el empate elige Jenny. Un 1 en Portfolio, Claridad o Contacto descarta, sume lo que sume.

## 10 · Qué se mide y qué prueba haría primero

Cuatro estados que no se mezclan: **WhatsApp abierto** (`whatsapp_click`: un toque, no una consulta), **mensaje recibido** (Jenny lo pasa a «En conversación»), **pedido recibido** (`consulta_enviada`, lo confirma el servidor) y **trabajo confirmado** (Jenny lo pasa a «Confirmada»). Se miran tres relaciones: consultas recibidas cada 100 visitas que abrieron un proyecto, mensajes recibidos sobre WhatsApp abiertos, y salidas a Instagram antes de consultar. Registro propio, sin publicidad, sin terceros y sin datos personales.

| Orden | Prueba | Hipótesis | Se cae si | Entonces |
|---|---|---|---|---|
| 1 | Salto a WhatsApp, apenas haya número: iPhone y Android, navegador común y el de Instagram, más una computadora | El chat se abre con el texto escrito en los cinco casos | Falla uno | Ahí se muestran también el número y «Copiar el mensaje» |
| 2 | Sin portal, sobre las propuestas: cinco clientas y cinco personas de producciones | Al menos ocho de diez llegan a su contacto en 30 segundos, sin ayuda | Llegan siete o menos | Las dos entradas suben a la primera pantalla de Inicio |
| 3 | «Ver trabajos» o «Consultar» primero en Inicio, cuatro semanas cada una | Mirar primero no baja las consultas recibidas cada 100 visitas | Bajan un tercio o más | «Consultar» pasa a ser el botón |
| 4 | El trabajo como punto de partida | Lo que llega desde un proyecto termina en presupuesto más seguido que lo de un botón general | Con 40 recibidas, no hay diferencia a favor | Se simplifican los mensajes |
| 5 | Precio a la vista en un servicio | Las consultas por ese servicio no bajan | Bajan más de un tercio en ocho semanas | Se vuelve a «de qué depende» |

De la 3 a la 5 son indicios, no estadística: para detectar una suba de 3 % a 4,5 % hacen falta unas 2.500 visitas por versión (cálculo propio; el 3 % es un supuesto). Hasta tener ese tráfico, se cambia una cosa por vez.

**Falta de Jenny, y qué destraba:** su número (todo) · si atiende en un lugar propio o se traslada (servicios y zona) · su email (pie y avisos) · qué producciones toma y si se queda en la jornada (opciones del pedido) · cuándo peina ella (página Peinado) · en cuánto responde (confirmaciones) · precios (punto 7).

## Lo que discuto

1. **El arreglo que más rinde no es el rediseño.** Según el código de `main`, el sitio publicado muestra un número falso mientras trabajamos. «Nadie toca `main`» está bien para el diseño; para esto le pediría a Tomás una excepción hoy, junto con el parche de veracidad que propone SEO: con el número real es una línea, y hasta tenerlo los botones deberían abrir su Instagram.
2. **El brief se queda corto** al explicar todo por el número de relleno. Con el número bien puesto seguirían faltando el formulario, la página de producciones y el contacto en ocho pantallas.
3. **«Contacto optimizado» no es una estética.** Si queda solo en la dirección D, D gana por el formulario: va igual en las cuatro. Y «Celebrity» y «Luxury» son nombres internos; en un título prometen algo que no se puede probar.
4. **WhatsApp no abre Inicio.** «Consultar en un minuto» se cumple con el enlace en texto y la barra. Es mi apuesta más discutible: cambio si la prueba 3 me contradice.
5. **Con Competencia, «dos entradas desde la portada».** Dos entradas, sí; antes de ver un trabajo, no. Lo primero que las dos necesitan saber es lo mismo: si es buena. Cambio si la prueba 2 falla.
6. **Con SEO, tres cosas.** El código solo no le dice nada a Jenny: la página va escrita. El resultado de Google y el botón usan la misma palabra, y es «presupuesto», no «cotización». Y si Peinado espera sin página, la opción queda igual en los formularios: quien quiere maquillaje y pelo tiene que poder decirlo.
7. **«Portfolio con categorías» choca con el material.** Hay nueve sesiones, que alcanzan para dos o tres categorías de tres trabajos. «Peinado» no puede ser una: dos fotos acreditan el pelo a otra persona y ninguna a Jenny.
8. **Los ocho datos de producción, todos presentes y no todos obligatorios.** Un pedido incompleto con un email vale más que uno perfecto que nadie envió.
9. **Contra mi propio informe:** no hablé con ninguna clienta ni con una productora. Lo más barato para corregirme es que Jenny les pregunte a cinco personas que ya la contrataron cómo la encontraron y qué las hizo dudar.
