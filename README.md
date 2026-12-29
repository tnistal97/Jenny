# Jenny Rojas · sitio y panel

Sitio profesional, portfolio y panel de Jenny Rojas, makeup, hair & brow artist de Buenos Aires. Publicado en https://jennymakeup.com.

## Trabajar en tu computadora

Hace falta Node.js 22.12 o posterior.

```bash
npm install
```

```bash
npm run dev
```

Abre en `http://localhost:3400`. No necesita base de datos ni claves: muestra el contenido de la carpeta `contenido/`.

Para usar también el panel, en otra terminal:

```bash
npm run db:local
```

Levanta un PostgreSQL propio en `.data/` y aplica las migraciones. Después, copiá `.env.example` a `.env.local`, completá `DATABASE_URL` con la dirección que imprime y un `APP_SECRET`, y creá tu acceso:

```bash
npm run admin:invitar -- --email=tu@mail.com --nombre="Tu nombre"
```

## Documentos

| Documento | Para qué |
|---|---|
| [`ops/README.md`](ops/README.md) | **Publicar, volver atrás, copias de seguridad** y todo lo del servidor |
| [`docs/recuperacion-del-diseno.md`](docs/recuperacion-del-diseno.md) | **El diseño vigente**: qué volvió de la primera versión, qué se conservó y cómo se publica |
| [`docs/para-jenny.md`](docs/para-jenny.md) | **Lo que falta que conteste Jenny**, con los mensajes listos para mandar |
| [`docs/tecnica/publicacion.md`](docs/tecnica/publicacion.md) | Las fotos, Google, los datos de las clientas y el mantenimiento |
| [`docs/tecnica/medicion.md`](docs/tecnica/medicion.md) | Qué se mide, y cómo conectar Search Console, Analytics y Ads |
| [`docs/tecnica/panel.md`](docs/tecnica/panel.md) | Guía del panel, para Jenny |
| [`docs/tecnica/arquitectura.md`](docs/tecnica/arquitectura.md) | Cómo está hecho, reglas y seguridad |
| [`docs/README.md`](docs/README.md) | Dónde está cada entregable |
| [`showroom/`](showroom/) | Las cuatro propuestas del rediseño, descartado, y su evaluación. `cd showroom && npm install && npm run fotos && npm run dev` |
| [`docs/debate/02-decisiones.md`](docs/debate/02-decisiones.md) | Qué se decidió, por qué y quién no estuvo de acuerdo |
| [`docs/estrategia/`](docs/estrategia/) | SEO, anuncios y conversión |
| [`docs/contenido/`](docs/contenido/) | Fotografías, Instagram y permisos |

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` · `npm run build` · `npm start` | Desarrollo, compilación y servidor |
| `npm test` · `npm run test:integracion` · `npm run test:e2e` · `npm run test:e2e:panel` | Pruebas |
| `npm run typecheck` · `npm run lint` | Tipos y estilo |
| `npm run publicar` · `npm run estado` · `npm run volver` · `npm run verificar` | El sitio publicado: [`ops/README.md`](ops/README.md) |
| `npm run listo` | Dice qué falta para poder publicar |
| `npm run respaldo` · `npm run restaurar` | Copia de una base que no es la del servidor. La publicada tiene las suyas |

La primera versión, que es la referencia visual, está en el commit `177a4a7`.
