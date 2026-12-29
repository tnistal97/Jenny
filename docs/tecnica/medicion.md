# Medición: qué se cuenta y cómo conectar Google

**Hoy no hay ninguna cuenta de Google conectada, ninguna campaña y ningún gasto.** El sitio ya cuenta por su lado las consultas y los toques en cada botón: se ven en el panel. Esta guía es para cuando Tomás y Jenny decidan conectar Google. Prender publicidad necesita la aprobación de Tomás.

## Qué se cuenta

Un toque no es una consulta, y una consulta no es un trabajo.

| Qué pasó | Nombre | En Google Ads |
|---|---|---|
| Tocó un botón de WhatsApp. No se sabe si mandó el mensaje | `whatsapp_click` | Nunca es conversión |
| Tocó el mail | `email_click` | Nunca es conversión |
| Tocó Instagram o TikTok, o empezó el formulario | `instagram_click`, `tiktok_click`, `formulario_inicio` | No se le manda a Google |
| Completó la consulta y se le abrió WhatsApp con el mensaje armado | `consulta_whatsapp` | **Conversión** |
| Mandó un pedido de presupuesto y el servidor lo guardó | `generate_lead` (en la base, `consulta_enviada`) | **Conversión** |
| Jenny le pasó un presupuesto | `Jenny - Consulta calificada` | Se sube con la planilla |
| Jenny confirmó la fecha | `Jenny - Reserva confirmada` | Se sube con la planilla. **Es la que vale** |

- Cada consulta lleva su código: si la página se recarga, Google la cuenta una sola vez.
- Una consulta que el sitio marcó como sospechosa no le informa nada a Google.
- **Nunca viaja lo que alguien escribió**: ni nombre, ni teléfono, ni mail, ni mensaje. Por eso en Google Ads no hay que activar las «conversiones mejoradas».
- En el panel no se mide nada.
- Desde Europa, el Reino Unido y Suiza, o con «No rastrear» prendido, Google funciona sin cookies. La publicidad personalizada está apagada siempre.

## Que no se mezcle con otros sitios

La cuenta publicitaria puede ser la misma que la de otro negocio. Lo demás, no:

| | Compartido | Propio de Jenny |
|---|---|---|
| Search Console | | La propiedad `jennymakeup.com` |
| Google Analytics | | Una propiedad y un flujo web. No sumar un flujo a la propiedad de otro sitio |
| Google Ads | La cuenta (`AW-…`) y la facturación | Las conversiones, con nombre «Jenny - …», las campañas, el presupuesto y el objetivo de cada campaña |

**Lo que hay que hacer sí o sí al compartir la cuenta.** Google [agrupa las conversiones por categoría](https://support.google.com/google-ads/answer/10995103), no por sitio, y cada campaña nueva usa de entrada los objetivos generales de la cuenta. Sin cambiar nada, una campaña de Jenny aprendería también de las consultas del otro negocio, y al revés. Se evita así:

1. En Google Ads → Objetivos → Resumen → «Objetivos personalizados», crear **«Jenny»** y poner adentro solo las conversiones de Jenny.
2. En **cada** campaña de Jenny → Configuración → «Objetivos de conversión», elegir los específicos de la campaña y dejar solo «Jenny» ([ayuda](https://support.google.com/google-ads/answer/9143218)).
3. Hacer lo mismo con las campañas del otro negocio, **antes** de crear las conversiones de Jenny. Si no, sus campañas van a empezar a contar las consultas de Jenny.

Los menús de Google cambian seguido: confirmar los nombres al hacerlo.

## Conectar, paso a paso

Las cuentas conviene crearlas con el Google de Jenny, que es la dueña, y darle acceso a Tomás. Todo se carga en el panel, en Más → Ajustes → «Estadísticas de Google». Nada va en el código.

### Search Console

No cuesta nada y se puede hacer ya, aunque el sitio todavía no aparezca en Google.

1. Entrar a [Search Console](https://search.google.com/search-console) → agregar propiedad → «Dominio» → `jennymakeup.com`.
2. Da un registro TXT: se carga donde se maneja el DNS del dominio. Si se prefiere la «etiqueta HTML», pegar su código en el panel, en «Search Console».
3. El día que se prenda «El sitio puede aparecer en Google», mandar `https://jennymakeup.com/sitemap.xml` y pedir la indexación del inicio y de los servicios.

### Google Analytics

1. Crear una propiedad «Jenny Rojas Makeup», con hora de Buenos Aires y pesos argentinos, y un flujo web para `https://jennymakeup.com`.
2. En ese flujo, apagar de la «medición mejorada» los clics salientes y los formularios: ya los cuenta el sitio.
3. Copiar el `G-…` al panel, en «Google Analytics».
4. Marcar `generate_lead` y `consulta_whatsapp` como eventos clave.

### Google Ads

**Sin crear campañas ni cargar presupuesto.**

1. Hacer primero [lo que separa a los dos negocios](#que-no-se-mezcle-con-otros-sitios).
2. Crear dos conversiones de sitio web, las dos con recuento «una»:

   | Nombre | Categoría | Su código va en el panel, en |
   |---|---|---|
   | Jenny - Pedido enviado | Enviar formulario de clientes potenciales | «Conversión: pedido enviado» |
   | Jenny - Consulta por WhatsApp | Contacto | «Conversión: consulta por WhatsApp» |

   El código es lo que va después de la barra en `AW-…/código`. El `AW-…` va en «Google Ads».
3. Dejar prendido el etiquetado automático. **No importar además las de Analytics:** la misma consulta se contaría dos veces.

### Consultas calificadas y reservas

Google no sabe qué consulta terminó en trabajo. El panel arma la planilla, sin datos personales, con el código del anuncio, la fecha y el importe de las reservas.

1. En Google Ads, crear dos conversiones de tipo «importación» desde clics, con el nombre **exacto**: `Jenny - Consulta calificada` y `Jenny - Reserva confirmada`. Esperar unas seis horas antes de la primera carga.
2. Una vez por semana: panel → Más → Copias → «Bajar para Google Ads», y subir ese archivo en Google Ads → Objetivos → Conversiones → Cargas ([ayuda](https://support.google.com/google-ads/answer/7014069)).

Entran las consultas de los últimos noventa días que llegaron por un anuncio. Repetir la carga no duplica: cada una lleva su código. Una reserva que se cayó deja de salir en la planilla.

Con unas quince reservas por mes, conviene que las campañas apunten a esa conversión y no a las consultas. Con menos, Google no tiene de qué aprender.

### Probar antes de gastar

1. Abrir `https://jennymakeup.com/?gclid=prueba-ficticia` y mandar un pedido de prueba.
2. Mirar que aparezca en el panel con origen Google Ads, y en Analytics → Tiempo real como `generate_lead`.
3. Borrar esa consulta en el panel.

## Enlaces para cada lugar

Así el panel sabe de dónde vino cada consulta. Los anuncios de Google no lo necesitan.

| Dónde | Enlace |
|---|---|
| Biografía de Instagram | `https://jennymakeup.com/?utm_source=instagram&utm_medium=social&utm_campaign=bio` |
| Historias | `https://jennymakeup.com/?utm_source=instagram&utm_medium=social&utm_campaign=historia` |
| TikTok | `https://jennymakeup.com/?utm_source=tiktok&utm_medium=social&utm_campaign=bio` |
| Perfil de Empresa en Google | `https://jennymakeup.com/?utm_source=google&utm_medium=organic&utm_campaign=perfil` |

El origen queda guardado noventa días en una cookie propia y viaja con la consulta.

## En el código

`src/lib/medir.ts` avisa, `src/components/sitio/Medicion.tsx` carga Google solo si hay un identificador, `src/lib/atribucion.ts` guarda el origen y `src/server/respaldo.ts` arma la planilla. Lo cubren `tests/unit/medir.test.ts` y `tests/integration/consultas.test.ts`. La política de seguridad admite los dominios de Google solo en el sitio público (`next.config.ts`).
