// Una línea arriba de todo que nunca aparece en el sitio público: dice que se está viendo algo sin publicar.
import type { Site } from '@/domain/sitio';

export function AvisoPrevio({ site, ruta }: { site: Site; ruta: string }) {
  if (site.source === 'borrador') return <p className="aviso-previo">Estás viendo los borradores. <a href={`/api/panel/vista-previa/?salir=1&ruta=${encodeURIComponent(ruta)}`}>Ver el sitio publicado</a> {/* Se ve dentro de un marco del panel, y el panel no se abre adentro de otro. */}<a href="/panel/" target="_top">Volver al panel</a></p>;
  if (!site.preview) return null;
  const esperan = new Set(site.projects.flatMap((p) => p.photos.filter((f) => f.photo.blocked).map((f) => f.photo.id))).size;
  const falta = [esperan > 0 && `${esperan} fotos sin permiso`, !site.settings.contacto.whatsapp && 'falta el WhatsApp'].filter(Boolean).join(' y ');
  return <p className="aviso-previo">Vista previa{falta && `: ${falta}`}.</p>;
}
