// Los estilos del sitio viajan dentro de la página: con 4G lento el primer texto aparece en 1,0 s y no en 1,8 (medido en
// Inicio). Los del panel van en su archivo, porque su política de seguridad no acepta estilos incrustados.
// Terminan en .pcss para que Next no los tome como hojas sueltas; adentro es CSS común.
import base from './base.pcss';
import sitio from './sitio.pcss';
import visor from './visor.pcss';

const CSS = [base, visor, sitio].join(' ').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/ ?([{};,]) ?/g, '$1').trim();
export const Estilos = () => <style dangerouslySetInnerHTML={{ __html: CSS }} />;
