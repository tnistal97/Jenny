# Auditoría final de seguridad y datos personales

Hecha el 27 de diciembre de 2026 por alguien que no construyó el sitio, sobre copias locales con datos inventados. Encontró **22 problemas: 3 altos, 7 medios y 12 bajos.** Están corregidos y cada uno que se puede probar tiene su prueba en `tests/integration/auditoria.test.ts` y `tests/unit/auditoria.test.ts`.

No encontró forma de entrar al panel sin permiso, de leer consultas sin ser la dueña ni de ejecutar código en el sitio.

| | Qué pasaba | Qué se hizo |
|---|---|---|
| **A1** | Un «no» o un plazo vencido sacaba la foto de las páginas, pero su dirección seguía abriendo | La dirección sigue la misma regla que las páginas: 404 para cualquiera sin la sesión del panel, y se saca de la red de Netlify |
| **A2** | La carga inicial perdía un «no» ya anotado y volvía a publicar esa foto | Entra con lo que ya se sabe. Un «no» nunca lleva plazo |
| **A3** | Con la base conectada, el sitio no compilaba. Las pruebas no lo veían porque compilaban sin ella | Compila, y las pruebas del panel compilan con la base. Si la base falta al compilar, el panel no se prende |
| **M1** | El plazo provisorio no vencía solo | Una tarea diaria lo vence a medianoche. Sin panel, el plazo no vale en el sitio publicado |
| **M2** | El mínimo de tres trabajos podía impedir que se bajara una foto | Una vez en línea, solo avisa |
| **M3** | Hasta el último paso de la puesta en marcha, «Retirar ya» dejaba abiertas las direcciones viejas | El panel lo dice al retirar y lo recuerda en Inicio hasta que se haga |
| **M4** | Borrar a una persona podía dejar datos suyos | Encuentra todas sus consultas por teléfono, mail o Instagram, de una a la otra y sin tope |
| **M5** | La página de Privacidad no siempre decía la verdad | Se arma sola según lo que esté prendido |
| **M6** | Los límites se esquivaban con IPv6 y no había un tope general | Cuenta la red y no la dirección, hay un tope por hora, y las contraseñas hacen cola |
| **M7** | Cada dirección inventada se armaba y se guardaba | Van todas a una misma página de «no está» |
| **B1–B12** | Datos en los registros de error, permisos de más para quien mantiene el sitio, un rol mal escrito que daba acceso total, subidas cortadas que quedaban para siempre, textos que prometían de más y otros detalles | Corregidos |

## Lo que queda por comprobar o decidir

- **En Netlify de verdad:** que al retirar una foto su red deje de tenerla. Es lo primero que hay que probar después de publicar el panel.
- **Las versiones anteriores** de Netlify conservan su propia copia de las fotos. Después de un retiro hay que borrarlas.
- **El mail de ingreso al panel** no tiene que ser el que está publicado: quien lo conozca puede trabar por un rato el ingreso desde un equipo nuevo.
- **Lo legal** (Ley 25.326): domicilio y mail para ejercer los derechos, los textos de la Resolución 14/2018, la inscripción de la base y los contratos con Netlify y Neon. Está en [publicacion.md](../tecnica/publicacion.md) y hay que confirmarlo con quien asesore a Jenny.
