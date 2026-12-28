import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EditorDePagina } from '@/components/panel/mas/EditorDePagina';
import { PAGE_KEYS, PAGES } from '@/domain/paginas';
import { abrir, leerFotosParaElegir, pedirCarga } from '@/lib/panel/lectura';
import { requireAdmin } from '@/server/auth';
import { createDocument, getDocument, listDocuments } from '@/server/documentos';

export const metadata: Metadata = { title: 'Textos' };

export default async function Pagina({ params }: { params: Promise<{ clave: string }> }) {
  const { actor } = await requireAdmin();
  await pedirCarga();
  const { clave: pedida } = await params;
  const clave = PAGE_KEYS.find((k) => k === pedida);
  if (!clave) notFound();
  let d = await getDocument('pagina', clave);
  if (!d) {
    // Una página que se sumó al sitio después de la carga inicial: empieza vacía.
    await createDocument(actor, 'pagina', { key: clave, draft: {} });
    d = await getDocument('pagina', clave);
  }
  if (!d) notFound();
  const trabajos = PAGES[clave].fields.some((f) => f.links) ? (await listDocuments('proyecto')).map((t) => ({ key: t.key, title: t.draft.title || t.key })) : [];
  return <EditorDePagina key={d.id} clave={clave} abierto={await abrir(d)} fotos={await leerFotosParaElegir()} trabajos={trabajos} />;
}
