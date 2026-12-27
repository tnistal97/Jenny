// Raíz del panel. Es una aplicación aparte del sitio: su propio html, sus estilos y su manifiesto, para que
// Jenny la pueda agregar a la pantalla de inicio del iPhone.
import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import './estilos/base.css';
import './estilos/piezas.css';
import './estilos/pantallas.css';

export const metadata: Metadata = {
  title: { default: 'Panel · Jenny Rojas', template: '%s · Panel de Jenny' },
  robots: { index: false, follow: false },
  manifest: '/panel/manifest.webmanifest',
  icons: { icon: { url: '/panel/icono.svg', type: 'image/svg+xml' }, apple: '/panel/icono-180.png' },
  appleWebApp: { capable: true, title: 'Jenny Rojas', statusBarStyle: 'default' },
  // Sin esto, el iPhone convierte fechas e importes en enlaces.
  formatDetection: { telephone: false, date: false, email: false, address: false },
};
export const viewport: Viewport = { themeColor: '#f7f6f3', colorScheme: 'light', viewportFit: 'cover' };

export default async function RaizDelPanel({ children }: { children: React.ReactNode }) {
  // Cada respuesta lleva su propio permiso para los scripts (src/proxy.ts): ninguna pantalla puede ser estática.
  await headers();
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}
