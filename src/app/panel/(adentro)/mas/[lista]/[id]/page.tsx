import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EditorDeCategoria, EditorDePregunta, EditorDePublicacion, EditorDeServicio, EditorDeTestimonio } from '@/components/panel/mas/Editores';
import { abrir, leerFotosParaElegir } from '@/lib/panel/lectura';
import { LISTAS } from '@/lib/panel/listas';
import { requireAdmin } from '@/server/auth';
import { getDocumentById, listDocuments } from '@/server/documentos';

interface Props { params: Promise<{ lista: string; id: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = LISTAS[(await params).lista];
  return { title: l ? l.nuevo.rotulo : 'No está' };
}

export default async function UnoDeMas({ params }: Props) {
  await requireAdmin();
  const { lista, id } = await params;
  const kind = Object.hasOwn(LISTAS, lista) ? LISTAS[lista]!.kind : null;
  switch (kind) {
    case 'pregunta': { const d = await getDocumentById(kind, id); if (d) return <EditorDePregunta key={id} abierto={await abrir(d)} />; break; }
    case 'testimonio': { const d = await getDocumentById(kind, id); if (d) return <EditorDeTestimonio key={id} abierto={await abrir(d)} />; break; }
    case 'publicacion': { const d = await getDocumentById(kind, id); if (d) return <EditorDePublicacion key={id} abierto={await abrir(d)} fotos={await leerFotosParaElegir()} />; break; }
    case 'categoria': {
      const d = await getDocumentById(kind, id);
      if (d) return <EditorDeCategoria key={id} abierto={await abrir(d)} trabajos={(await listDocuments('proyecto')).filter((p) => p.draft.category === d.key).length} />;
      break;
    }
    case 'servicio': {
      const d = await getDocumentById(kind, id);
      if (!d) break;
      const trabajos = (await listDocuments('proyecto')).flatMap((p) => (p.published ? [{ key: p.key, title: p.published.title, crafts: p.published.crafts }] : []));
      return <EditorDeServicio key={id} abierto={await abrir(d)} fotos={await leerFotosParaElegir()} trabajos={trabajos} />;
    }
  }
  notFound();
}
