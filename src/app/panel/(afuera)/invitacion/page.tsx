import type { Metadata } from 'next';
import { Invitacion } from '@/components/panel/ingreso/Invitacion';

export const metadata: Metadata = { title: 'Tu invitación' };

export default function PaginaDeInvitacion() {
  return <Invitacion />;
}
