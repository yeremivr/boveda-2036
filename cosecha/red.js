// COSECHA · red. Todo el tráfico viaja por un servidor MQTT PÚBLICO (cualquiera puede suscribirse).
// Eso es a propósito: así se ve el tráfico real de internet desde los ojos de un espía.
import { connect } from '../lib/mqtt_5.17.0.esm.js';

export const SERVIDORES = [
  { nombre: 'broker.emqx.io', url: 'wss://broker.emqx.io:8084/mqtt' },
  { nombre: 'broker.hivemq.com', url: 'wss://broker.hivemq.com:8884/mqtt' },
  { nombre: 'test.mosquitto.org', url: 'wss://test.mosquitto.org:8081/mqtt' }
];
const RAIZ = 'upc-cripto-g5/cosecha/v1';

function intentar(url, ms) {
  return new Promise((ok, mal) => {
    const c = connect(url, {
      clientId: 'cs_' + Math.random().toString(36).slice(2, 12),
      clean: true, keepalive: 30, reconnectPeriod: 2000, connectTimeout: ms, protocolVersion: 4
    });
    const t = setTimeout(() => { c.end(true); mal(new Error('tiempo')); }, ms + 500);
    c.once('connect', () => { clearTimeout(t); ok(c); });
    c.once('error', e => { clearTimeout(t); c.end(true); mal(e); });
  });
}

// Conecta al primer servidor que responda (o al indicado). Devuelve un canal de la sala.
export async function abrirSala(sala, { indice = null, url = null, ms = 6000 } = {}) {
  const lista = url ? [{ nombre: new URL(url).host, url }]
    : indice !== null ? [SERVIDORES[indice]] : SERVIDORES;
  let ultimo;
  for (const s of lista) {
    try {
      const c = await intentar(s.url, ms);
      return canal(c, sala, s, url ? null : SERVIDORES.indexOf(s));
    } catch (e) { ultimo = e; }
  }
  throw ultimo || new Error('sin servidor');
}

function canal(c, sala, servidor, indice) {
  const base = `${RAIZ}/${sala}/`;
  const oyentes = new Map();
  c.on('message', (topico, buf) => {
    if (!topico.startsWith(base)) return;
    const resto = topico.slice(base.length);
    let dato;
    try { dato = JSON.parse(new TextDecoder().decode(buf)); } catch { return; }
    for (const [patron, fn] of oyentes) {
      if (patron === resto || (patron.endsWith('/#') && resto.startsWith(patron.slice(0, -1)))) fn(dato, resto);
    }
  });
  const estadoCb = new Set();
  c.on('offline', () => estadoCb.forEach(f => f(false)));
  c.on('connect', () => estadoCb.forEach(f => f(true)));
  return {
    servidor, indice,
    on(patron, fn) { oyentes.set(patron, fn); c.subscribe(base + patron, { qos: 0 }); },
    send(topico, dato, { retener = false, qos = 0 } = {}) {
      c.publish(base + topico, JSON.stringify(dato), { retain: retener, qos });
    },
    limpiar(topico) { c.publish(base + topico, '', { retain: true, qos: 0 }); },
    alCambiar(fn) { estadoCb.add(fn); },
    cerrar() { c.end(true); }
  };
}
