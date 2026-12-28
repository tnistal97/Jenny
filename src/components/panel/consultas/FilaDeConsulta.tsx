import Link from 'next/link';
import { INQUIRY_KIND_LABEL, INQUIRY_STATUS_LABEL, PRODUCTION_TYPE_LABEL, type ProductionType } from '@/domain/estados';
import { diaCompleto, mayuscula, momento } from '@/lib/panel/palabras';
import type { InquiryItem } from '@/server/consultas';

export const tipoDeConsulta = (c: Pick<InquiryItem, 'kind' | 'type'>) => (c.kind === 'produccion' ? (c.type ? PRODUCTION_TYPE_LABEL[c.type as ProductionType] ?? 'Producción' : 'Producción') : INQUIRY_KIND_LABEL[c.kind]);

export function FilaDeConsulta({ consulta: c, sinEstado }: { consulta: InquiryItem; sinEstado?: boolean }) {
  const cuando = c.eventDate && mayuscula(diaCompleto(c.eventDate));
  return (
    <Link className="fila" href={`/panel/consultas/${c.id}/`}>
      <span className="cuerpo">
        <b>{c.name ?? 'Sin nombre'}{c.company && <span className="suave"> · {c.company}</span>}</b>
        <span>{[tipoDeConsulta(c), cuando, c.location].filter(Boolean).join(' · ')}</span>
        <small>{!sinEstado && <b className="estado">{c.suspicious ? 'Sospechosa' : INQUIRY_STATUS_LABEL[c.status]}</b>} {momento(c.createdAt)}</small>
      </span>
    </Link>
  );
}
