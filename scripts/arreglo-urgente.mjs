// Arreglo mínimo del sitio que está publicado hoy, mientras se termina el rediseño. No cambia el diseño.
//
//   git switch -c arreglo-urgente origin/main
//   git show claude/upbeat-hamilton-144wng:scripts/arreglo-urgente.mjs > /tmp/arreglo-urgente.mjs
//   node /tmp/arreglo-urgente.mjs [--whatsapp 5491123456789]
//
// Qué hace:
//   1. Los botones de WhatsApp apuntan a un número de relleno: pasan al Instagram de Jenny, o al número real si se indica.
//   2. Saca los datos inventados que lee Google: puntaje 5.0, doce reseñas y preguntas de una plantilla.
//   3. Saca los comentarios de Instagram usados como reseñas y la lista de nombres sin confirmar.
//   4. Baja la foto en ropa interior, que no tiene crédito ni permiso.
//   5. Quita el panel de /admin/, que tenía la contraseña a la vista de cualquiera.
//   6. La dirección que se le informa a Google es la verdadera, no un dominio sin confirmar.
//   7. Los mensajes saludan a Jenny, no a «Jennifer», y una foto deja de decir que es ella: nadie lo confirmó.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

if (!existsSync('src/lib/content.ts') || !existsSync('src/app/admin')) {
  console.error('Corré este archivo parado en una rama nueva hecha desde main: acá no está el sitio anterior.');
  process.exit(1);
}
const i = process.argv.indexOf('--whatsapp');
const numero = i > 0 ? process.argv[i + 1].replace(/\D/g, '') : null;
if (numero && !/^549\d{10}$/.test(numero)) { console.error('El número va con 54, 9, código de área y número: 5491123456789.'); process.exit(1); }

function cambiar(archivo, cambios) {
  let s = readFileSync(archivo, 'utf8');
  for (const [de, a] of cambios) {
    const antes = s;
    s = s.replace(de, a);
    if (s === antes) { console.error(`No encontré qué cambiar en ${archivo}: ${String(de).slice(0, 70)}`); process.exit(1); }
  }
  writeFileSync(archivo, s);
  console.log(`✓ ${archivo}`);
}

// 1. Contacto
if (numero) cambiar('src/lib/content.ts', [["whatsapp: '5491100000000'", `whatsapp: '${numero}'`]]);
else {
  cambiar('src/lib/whatsapp.ts', [["  const digits = onlyDigits(number);\n", "  const digits = onlyDigits(number);\n  // Número de relleno: hasta tener el de Jenny, los botones llevan a su Instagram.\n  if (/(\\d)\\1{6}/.test(digits)) return 'https://ig.me/m/jennyrojas.makeup';\n"]]);
  cambiar('src/components/layout/Footer.tsx', [['WhatsApp · +{general.whatsapp}', 'Escribime por Instagram'], ["label: 'WhatsApp' },", "label: 'Mensaje' },"]]);
  cambiar('src/components/ui/WhatsAppButton.tsx', [['aria-label="Escribir por WhatsApp"', 'aria-label="Escribir a Jenny"']]);
}

// 2 y 3. Datos inventados, reseñas y nombres sin confirmar
cambiar('src/app/layout.tsx', [["import { SeoJsonLd } from '@/components/SeoJsonLd';\n", ''], ['        <SeoJsonLd />\n', '']]);
rmSync('src/components/SeoJsonLd.tsx');
cambiar('src/app/page.tsx', [
  ["import { ConfianEnMi } from '@/components/sections/ConfianEnMi';\n", ''], ["import { Testimonials } from '@/components/sections/Testimonials';\n", ''],
  ['        <ConfianEnMi />\n        <Testimonials />\n', ''],
]);
cambiar('src/lib/content.ts', [
  // 4. La foto en ropa interior
  [/      \{\n        id: 'pr-editorial-glow',[\s\S]*?\n      \},\n/, ''],
  [/\n    items: \[\n      \{ id: 't1'[\s\S]*?\n    \],/, '\n    items: [],'], ["rating: '5.0'", "rating: ''"],
  // 6. Dirección verdadera
  ["siteUrl: 'https://jennyrojas.com.ar'", "siteUrl: 'https://portafoliojenny.netlify.app'"],
]);
for (const f of ['public/images/portfolio/caro-calvagni/caro-3.jpg', 'public/images/portfolio/editorial/editorial-glow.jpg']) if (existsSync(f)) rmSync(f);

// 7. Su nombre es Jenny, y no consta quién aparece en esa foto
cambiar('src/components/sections/About.tsx', [['alt="Jennifer, maquilladora profesional, trabajando con sus brochas en CABA"', 'alt="Mujer de traje blanco con un ramo de flores, ondas oscuras y maquillaje de tonos cálidos"']]);
for (const f of ['src/components/sections/Bridal.tsx', 'src/components/sections/Contact.tsx', 'src/components/sections/Packages.tsx', 'src/components/portfolio/PortfolioExperience.tsx']) cambiar(f, [[/Hola Jennifer!/g, '¡Hola Jenny!']]);

// 5. Panel viejo
for (const f of ['src/app/admin', 'src/components/admin']) rmSync(f, { recursive: true });
cambiar('src/app/robots.ts', [["disallow: '/admin'", 'disallow: []']]);
cambiar('.env.example', [[/# Contraseña del panel[\s\S]*?NEXT_PUBLIC_JENNIFER_ADMIN_PASS=.*\n/, '']]);
cambiar('README.md', [[/NEXT_PUBLIC_JENNIFER_ADMIN_PASS=.*\n/, '']]);
console.log('\nListo. Falta compilar (npm ci && npm run build), mirar out/ y subir la rama.');
