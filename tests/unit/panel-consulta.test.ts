import { describe, expect, it } from 'vitest';
import { leerImporte, leerMensaje, paraWhatsapp, saludo, telefonoLindo } from '@/lib/panel/consulta';

describe('un mensaje pegado', () => {
  const hoy = '2026-12-27';
  it('del sitio: saca el nombre y la fecha que viene', () => {
    expect(leerMensaje('Hola Jenny, soy Lucía. Te consulto por maquillaje para el sábado 20 de marzo, en Palermo. ¿Podés ese día? (web: maquillaje · K7QF2M)', hoy)).toEqual({ nombre: 'Lucía', telefono: null, fecha: '2027-03-20' });
    expect(leerMensaje('Hola Jenny, soy Lucía Ficticia, de Estudio Ejemplo.', hoy).nombre).toBe('Lucía Ficticia');
  });
  it('copiado de WhatsApp: la fecha del mensaje no es la del trabajo', () => {
    expect(leerMensaje('[27/12 15:32] Lucía Prueba: hola! tenés lugar el 15/1?', hoy)).toEqual({ nombre: 'Lucía Prueba', telefono: null, fecha: '2027-01-15' });
    expect(leerMensaje('[27/12 15:32] +54 9 11 2233-4455: hola', hoy)).toEqual({ nombre: null, telefono: '+54 9 11 2233-4455', fecha: null });
    expect(leerMensaje('hola, soy de Palermo y quería saber precios. mi numero 11 2233 4455', hoy)).toEqual({ nombre: null, telefono: '11 2233 4455', fecha: null });
  });
});

describe('importes y teléfonos', () => {
  it('entiende los importes como se escriben acá', () => {
    expect(['80000', '80.000', '$ 80.000', '80.000,50', '1.250.000', '150.5'].map(leerImporte)).toEqual([80000, 80000, 80000, 80000.5, 1250000, 150.5]);
    expect(['', 'a confirmar', '0', '-5'].map(leerImporte)).toEqual([null, null, null, null]);
  });
  it('arma el número para WhatsApp, también uno de otro país', () => {
    expect(paraWhatsapp('11 15 2233-4455')).toBe('5491122334455');
    expect(paraWhatsapp('+1 305 555 1234')).toBe('13055551234');
    expect(paraWhatsapp('')).toBeNull();
    expect(telefonoLindo('5491122334455')).toBe('11 2233-4455');
  });
  it('saluda por el nombre de pila', () => {
    expect(saludo({ name: 'Lucía Prueba', eventDate: '2027-03-20' })).toBe('¡Hola, Lucía! Soy Jenny. Vi tu consulta para el sábado 20 de marzo.');
    expect(saludo({ name: null, eventDate: null })).toBe('¡Hola! Soy Jenny. Vi tu consulta.');
  });
});
