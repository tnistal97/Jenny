import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FormularioDeIngreso } from '@/components/panel/ingreso/FormularioDeIngreso';
import { getSession } from '@/server/auth';

export const metadata: Metadata = { title: 'Ingresar' };

export default async function Ingresar() {
  if (await getSession()) redirect('/panel/');
  return (
    <>
      <h1>Entrá a tu panel</h1>
      <FormularioDeIngreso />
      <p className="chico suave parrafo">¿Te olvidaste la contraseña? Pedile un enlace nuevo a quien mantiene el sitio: te deja elegir otra.</p>
    </>
  );
}
