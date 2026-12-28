// Lo que se ve antes de entrar: sin menú, con una sola cosa para hacer por pantalla.
import { Listo } from '@/components/panel/marco/Listo';
import { panelReady } from '@/server/env';

export default function Afuera({ children }: { children: React.ReactNode }) {
  return (
    <div className="puerta">
      <header>Jenny Rojas</header>
      <main>
        {panelReady() ? children : (
          <>
            <h1>El panel todavía no está prendido</h1>
            <p className="parrafo">El sitio funciona igual. Falta conectarle la base de datos: lo hace quien lo mantiene, y los pasos están en la guía de publicación.</p>
            <p><a href="/">Ir al sitio</a></p>
          </>
        )}
        <Listo />
      </main>
    </div>
  );
}
