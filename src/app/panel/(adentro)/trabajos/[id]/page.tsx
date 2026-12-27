import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EditorDeTrabajo } from '@/components/panel/trabajo/EditorDeTrabajo';
import { abrir, fotosDe } from '@/lib/panel/lectura';
import { nombreDe } from '@/lib/panel/tipos';
import { requireAdmin } from '@/server/auth';
import { getDocumentById, listDocuments } from '@/server/documentos';

export const metadata: Metadata = { title: 'Trabajo' };

export default async function Trabajo({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const d = await getDocumentById('proyecto', (await params).id);
  if (!d) notFound();
  const otros = (await listDocuments('proyecto')).filter((o) => o.id !== d.id && o.published);
  return (
    <EditorDeTrabajo key={d.id} abierto={await abrir(d)} fotos={await fotosDe(d.draft)}
      categorias={(await listDocuments('categoria')).map((c) => ({ key: c.key, name: c.draft.name, rule: c.draft.rule }))}
      otros={otros.map((o) => ({ key: o.key, title: nombreDe('proyecto', o.key, o.draft) }))} />
  );
}
