import { crearReceptor, sellarClasico, sellarHibrido, bytes, valido, shorClasico, shorHibrido, soportaX25519, hex, deB64 } from './cripto.js';
import { abrirSala, SERVIDORES } from './red.js';

const A0 = 2026;
const Z = 2028 + (crypto.getRandomValues(new Uint8Array(1))[0] % 3); // escenario agresivo: Q-Day entre 2028 y 2030 (2 a 4 años), año secreto
const PROHIBIDAS = ['conchatumadre', 'ctm', 'csm', 'puta', 'mierda', 'idiota', 'estupid', 'estúpid', 'imbecil', 'imbécil', 'cojud', 'huevon', 'huevón', 'pendej', 'marica', 'carajo', 'verga', 'chucha'];
const limpiar = (s, n) => {
  let t = String(s ?? '').replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  for (const w of PROHIBIDAS) t = t.replace(new RegExp(w + '\\w*', 'gi'), '***');
  return t;
};
const $ = id => document.getElementById(id);
const esperar = ms => new Promise(r => setTimeout(r, ms));
const num = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const gs = window.gsap;
const ALFA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const azar = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ALFA[b % ALFA.length]).join('');
const guardar = (k, v) => { try { sessionStorage.setItem(k, v); } catch {} };
const leer = k => { try { return sessionStorage.getItem(k); } catch { return null; } };
const hora = d => d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const fecha = d => d.toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
const seg = ms => { const t = Math.round(ms / 1000); return t < 60 ? t + ' s' : Math.floor(t / 60) + ' min ' + (t % 60) + ' s'; };
const nivel = v => Number.isFinite(+v) && v !== null && v !== '' ? Math.max(0, Math.min(100, Math.round(+v))) : null;
const xTxt = x => x >= 10 ? 'más de 4 años' : `${x} años`;

const ETIQUETAS = [['hid', 'Huella única'], ['modelo', 'Modelo'], ['so', 'Sistema'], ['nav', 'Navegador'], ['postura', 'Posición'], ['tecleo', 'Tecleo'], ['pantalla', 'Pantalla'], ['bateria', 'Batería'], ['red', 'Red'], ['idioma', 'Idioma'], ['zona', 'Zona horaria'], ['cpu', 'Procesador'], ['ram', 'Memoria'], ['tema', 'Tema']];
const limpiarHuella = h => {
  const o = {};
  if (h && typeof h === 'object') for (const [k] of ETIQUETAS) if (typeof h[k] === 'string' && h[k]) o[k] = limpiar(h[k], 44);
  return o;
};
const P = new URLSearchParams(location.hash.slice(1));
if (P.get('s')) modoCelular(P.get('s').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
else modoPantalla();

/* =================================================================== */
/* =========================== PANTALLA ============================== */
/* =================================================================== */
async function modoPantalla() {
  $('pantalla').hidden = false;
  if (!(await soportaX25519())) { $('vacio').textContent = 'Este navegador no soporta X25519. Usa Chrome, Edge, Firefox o Safari actualizados.'; return; }

  const rx = await crearReceptor();
  const sala = azar(4);
  $('salaCod').textContent = sala;
  const urlBroker = new URLSearchParams(location.search).get('broker'); // solo pruebas locales
  const G = { fase: 'captura', ronda: 1, filas: [], porId: new Map(), n: 0, leg: 0, red: null, destino: 'sin servidor', bots: 0, ocupado: false, libre: false };

  /* ---------- filas de la captura ---------- */
  const filas = $('filas');
  function alto() {
    const h = filas.clientHeight, n = Math.max(1, G.filas.length);
    filas.style.setProperty('--fila', Math.max(24, Math.min(46, Math.floor(h / n))) + 'px');
  }
  addEventListener('resize', alto);

  function celda(t, cl = '') { const s = document.createElement('span'); s.textContent = t; if (cl) s.className = cl; return s; }
  function capturar(d, bot = false) {
    if (G.fase !== 'captura') return null;
    const clave = d.id + ':' + G.ronda;
    if (G.porId.has(clave) || G.filas.length >= 150) return null;
    const modo = G.ronda === 1 ? 'c' : 'h';
    if (d.modo !== modo || !valido(d.paquete, modo)) return null;
    const ahora = new Date();
    const f = {
      id: d.id, bot, n: ++G.n, nombre: limpiar(d.nombre, 16) || 'anónimo', equipo: limpiar(d.equipo, 40) || 'desconocido',
      x: [2, 3, 4, 10].includes(+d.x) ? +d.x : 10, huella: limpiarHuella(d.huella), modo, paquete: d.paquete, t: ahora, b: bytes(d.paquete), oculto: false, res: null
    };
    const el = document.createElement('div');
    el.className = 'fila nueva' + (modo === 'h' ? ' pq' : '');
    f.cont = celda(hex(deB64(d.paquete.c), 22) + '…', 'cont');
    const eq = [f.huella.modelo, f.huella.so].filter(Boolean).join(' · ') || f.equipo;
    f.ahora = celda('', 'vivo');
    f.v = { est: f.huella.postura || '', bat: nivel(parseInt(f.huella.bateria)), fuera: 0, movs: 0, salidas: [] };
    pintarVivo(f);
    el.append(celda(f.n, 'num'), celda(hora(ahora), 'mono'), celda(f.nombre, 'org'), celda(eq, 'dim'), f.ahora,
      celda(G.destino, 'dim mono'), celda(modo === 'h' ? 'WSS · ML-KEM-768' : 'WSS · X25519', modo === 'h' ? 'proto pq' : 'proto'),
      celda(num(f.b), 'der mono'), f.cont);
    el.title = 'Clic para ocultar esta fila';
    el.addEventListener('click', () => { f.oculto = !f.oculto; el.classList.toggle('oculto', f.oculto); });
    f.el = el;
    filas.prepend(el);
    mostrarFicha(f);
    G.filas.push(f); G.porId.set(clave, f);
    $('vacio').hidden = true;
    $('nCap').textContent = G.filas.length; $('nCola').textContent = G.filas.length;
    const li = document.createElement('li');
    li.append(celda(f.nombre), celda(f.equipo));
    $('cola').prepend(li);
    alto();
    if (!bot) G.red?.send('cap/' + d.id, { ronda: G.ronda, hora: hora(ahora), fecha: fecha(ahora), destino: G.destino, bytes: f.b, n: f.n, hexa: hex(deB64(d.paquete.c), 16) }, { retener: true, qos: 1 });
    return f;
  }

  /* ---------- ficha del dispositivo ---------- */
  let fichaT = null;
  function mostrarFicha(f) {
    ficha('Nuevo dispositivo', f.nombre, ETIQUETAS.filter(([k]) => f.huella[k]).map(([k, t]) => [t, f.huella[k]]), f.t, 'Leído por la página, sin pedir permiso');
  }
  function ficha(tit, nombre, pares, t, pie) {
    const dl = $('fhDatos');
    $('fhTit').textContent = tit; $('fhNombre').textContent = nombre; $('fhHora').textContent = hora(t); $('fhPie').textContent = pie;
    dl.innerHTML = '';
    for (const [a, b] of pares) {
      const dt = document.createElement('dt'); dt.textContent = a;
      const dd = document.createElement('dd'); dd.textContent = b;
      dl.append(dt, dd);
    }
    const fi = $('ficha'); fi.hidden = false;
    gs.fromTo(fi, { opacity: 0, x: 30 }, { opacity: 1, x: 0, duration: .35 });
    clearTimeout(fichaT);
    fichaT = setTimeout(() => gs.to(fi, { opacity: 0, duration: .4, onComplete: () => { fi.hidden = true; } }), 3800);
  }

  /* ---------- telemetría en vivo (lo que el celular entrega sin pedir permiso) ---------- */
  function pintarVivo(f) {
    const v = f.v;
    if (v.fuera) { f.ahora.textContent = 'fuera de la página · ' + seg(Date.now() - v.fuera); f.ahora.className = 'vivo fuera'; }
    else { f.ahora.textContent = [v.est || 'en la página', v.bat !== null && '🔋 ' + v.bat + ' %'].filter(Boolean).join(' · '); f.ahora.className = 'vivo'; }
  }
  setInterval(() => { for (const f of G.filas) if (f.v.fuera) pintarVivo(f); }, 1000);
  function vivo(f, d) {
    const v = f.v;
    if (typeof d.est === 'string' && d.est) v.est = limpiar(d.est, 30);
    if (nivel(d.bat) !== null) v.bat = nivel(d.bat);
    if (Number.isFinite(d.movs)) v.movs = Math.max(0, Math.min(999, d.movs | 0));
    if (d.fuera === true && !v.fuera) v.fuera = Date.now();
    if (d.fuera === false && (v.fuera || d.volvio)) {
      const o = d.volvio && typeof d.volvio === 'object' ? d.volvio : {};
      const s = { sal: limpiar(o.sal, 8) || hora(new Date(v.fuera || Date.now())), ms: Math.max(0, Math.min(36e5, +o.ms || (v.fuera ? Date.now() - v.fuera : 0))), b0: nivel(o.b0), b1: nivel(o.b1) };
      v.salidas.push(s); v.fuera = 0;
      if (G.fase === 'captura') ficha('Volvió a la página', f.nombre, [
        ['Salió', s.sal], ['Fuera', seg(s.ms)], ['Volvió', hora(new Date())],
        ...(s.b0 !== null && s.b1 !== null ? [['Batería', `${s.b0} % → ${s.b1} %`]] : []),
        ...(v.movs ? [['Levantó el celular', v.movs + (v.movs === 1 ? ' vez' : ' veces')]] : []),
        ...(v.est ? [['Ahora', v.est]] : [])
      ], new Date(), 'No sé qué hizo afuera. Sé cuándo, cuánto y cómo.');
    }
    pintarVivo(f);
  }

  let libreT = null;
  function minuto() {
    if (G.fase !== 'captura' || G.ocupado) return;
    if (G.libre) return finMinuto();
    cerrarQR(); $('resumen').hidden = true;
    G.libre = true;
    for (const f of G.filas) Object.assign(f.v, { movs0: f.v.movs, sal0: f.v.salidas.length, bat0: f.v.bat });
    publicar();
    let s = 60; $('mSeg').textContent = s; $('minuto').hidden = false;
    libreT = setInterval(() => { s--; $('mSeg').textContent = s; if (s <= 0) finMinuto(); }, 1000);
    for (const f of G.filas) {
      if (!f.bot || Math.random() > .8) continue;
      const ida = 1500 + Math.random() * 12000, dur = Math.min(52000 - ida, 9000 + Math.random() * 38000);
      setTimeout(() => {
        if (!G.libre) return;
        const b0 = f.v.bat, sal = hora(new Date());
        vivo(f, { fuera: true });
        setTimeout(() => {
          const b1 = b0 === null ? null : Math.max(1, b0 - (Math.random() < .45 ? 1 : 0));
          vivo(f, { fuera: false, est: Math.random() < .6 ? 'en la mano' : 'sobre la mesa · boca arriba', bat: b1, movs: f.v.movs + 1 + (Math.random() * 3 | 0), volvio: { sal, ms: dur, b0, b1 } });
        }, dur);
      }, ida);
    }
  }
  function finMinuto() {
    clearInterval(libreT); G.libre = false; publicar();
    $('minuto').hidden = true;
    const salieron = [], movieron = [];
    let gastada = 0;
    for (const f of G.filas) {
      const v = f.v, nuevas = v.salidas.slice(v.sal0 ?? 0);
      const ms = nuevas.reduce((t, s) => t + s.ms, 0) + (v.fuera ? Date.now() - v.fuera : 0);
      if (nuevas.length || v.fuera) salieron.push({ f, ms, s: nuevas[0], ahora: !!v.fuera });
      if (v.movs > (v.movs0 ?? 0)) movieron.push(f);
      if (v.bat0 != null && v.bat !== null && v.bat < v.bat0) gastada += v.bat0 - v.bat;
    }
    $('rSal').textContent = salieron.length; $('rTot').textContent = G.filas.length;
    $('rProm').textContent = salieron.length ? seg(salieron.reduce((t, x) => t + x.ms, 0) / salieron.length) : '0 s';
    $('rMov').textContent = movieron.length; $('rBat').textContent = gastada + ' %';
    const ul = $('rLista'); ul.innerHTML = '';
    for (const x of salieron.sort((a, b) => b.ms - a.ms).slice(0, 7)) {
      const li = document.createElement('li');
      const b = x.s && x.s.b0 !== null && x.s.b1 !== null ? ` · 🔋 ${x.s.b0} → ${x.s.b1} %` : '';
      li.append(celda(x.f.nombre, 'org'), celda(x.ahora ? `sigue fuera · ${seg(x.ms)}` : `salió ${x.s.sal} · ${seg(x.ms)} fuera${b}`, 'mono'));
      ul.append(li);
    }
    const r = $('resumen'); r.hidden = false;
    gs.fromTo(r.querySelectorAll('.rIn > *'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: .6, stagger: .35 });
  }

  /* ---------- Q-Day ---------- */
  async function qday() {
    if (G.fase !== 'captura' || G.ocupado) return;
    if (G.libre) finMinuto();
    G.ocupado = true; G.fase = 'qday';
    cerrarQR(); $('resumen').hidden = true; publicar();
    $('recTxt').textContent = 'captura cerrada · ' + G.filas.length + ' paquetes';
    $('rec').classList.add('parado');
    const v = $('viaje'), va = $('viajeAnio'), ru = $('rumor'), vi = $('viajeIn');
    $('viajeTit').style.opacity = 0; $('viajeTxt').style.opacity = 0;
    v.hidden = false; va.textContent = A0; vi.style.opacity = 0; ru.hidden = false;
    await gs.fromTo(v, { opacity: 0 }, { opacity: 1, duration: .5 });
    await gs.fromTo(ru.children, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .7, stagger: .9 });
    await esperar(2600);
    await gs.to(ru, { opacity: 0, duration: .5 });
    ru.hidden = true; ru.style.opacity = '';
    await gs.to(vi, { opacity: 1, duration: .3 });
    const o = { a: A0 };
    await gs.to(o, { a: Z, duration: 1.2 + (Z - A0) * .45, ease: 'power2.in', onUpdate: () => { va.textContent = Math.round(o.a); } });
    va.classList.add('qd');
    await gs.to(['#viajeTit', '#viajeTxt'], { opacity: 1, duration: .5, stagger: .25 });
    await esperar(1700);
    await gs.to(v, { opacity: 0, duration: .5 });
    v.hidden = true; va.classList.remove('qd');
    const b = $('anio'); b.textContent = Z; b.classList.add('qd');

    let pausa = 700;
    for (const f of G.filas) {
      f.el.classList.add('foco');
      if (f.modo === 'c') {
        let texto, borrador = '';
        try { texto = await shorClasico(f.paquete, rx.x.priv); } catch { f.el.classList.remove('foco'); continue; }
        try { const j = JSON.parse(texto); if (j && typeof j.s === 'string') { texto = j.s; borrador = typeof j.b === 'string' ? j.b : ''; } } catch {}
        const vigente = A0 + f.x > Z; // Mosca con y = 0: ¿el dato aún debía ser secreto en el Q-Day?
        f.res = vigente ? 'leido' : 'caduco';
        f.cont.textContent = f.oculto ? '[oculto por el presentador]' : '“' + limpiar(texto, 70) + '”';
        f.el.classList.add(f.res);
        if (vigente) { G.leg++; $('nLeg').textContent = G.leg; }
        else f.cont.textContent += `  · pidió ${xTxt(f.x)}, ya caducó`;
        if (borrador && !f.oculto) f.cont.textContent += '  · + texto borrado recuperado';
      } else {
        f.res = 'sellado';
        f.error = await shorHibrido(f.paquete, rx.x.priv);
        f.cont.textContent = `sellado · AES-GCM: ${f.error} · Shor no resuelve ML-KEM`;
        f.el.classList.add('sellado');
      }
      if (!f.bot) G.red?.send('ver/' + f.id, { ronda: G.ronda, res: f.res, z: Z, x: f.x, hora: hora(f.t), fecha: fecha(f.t) }, { retener: true, qos: 1 });
      await esperar(pausa);
      f.el.classList.remove('foco');
      pausa = Math.max(110, pausa * .86);
    }
    $('recTxt').textContent = G.ronda === 1 ? `descifrado en ${Z}` : `intento de descifrado en ${Z}`;
    const r = $('remate');
    r.textContent = G.ronda === 1
      ? 'Nadie rompió el cifrado en 2026. Solo se guardó.'
      : 'Mismo ataque, mismo año. Con ML-KEM-768 no se pudo leer nada.';
    r.hidden = false;
    gs.fromTo(r, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .8 });
    G.fase = 'fin'; G.ocupado = false;
    publicar();
  }

  /* ---------- ronda 2 ---------- */
  function ronda2() {
    if (G.fase !== 'fin' || G.ronda !== 1) return;
    G.ronda = 2; G.fase = 'captura'; G.filas = []; G.leg = 0;
    filas.innerHTML = ''; $('cola').innerHTML = '';
    $('nCap').textContent = 0; $('nLeg').textContent = 0; $('nCola').textContent = 0;
    $('remate').hidden = true;
    const b = $('anio'); b.textContent = A0; b.classList.remove('qd');
    $('rec').classList.remove('parado'); $('recTxt').textContent = 'capturando tráfico · ronda 2';
    $('bajada').innerHTML = 'Contenido cifrado con <b>X25519 + ML-KEM-768</b> (híbrido, FIPS 203). Visible sin descifrar: <b>origen, equipo, hora, destino y tamaño</b>.';
    $('vacio').hidden = false; $('vacio').textContent = 'Ronda 2 · esperando tráfico post-cuántico…';
    $('qrPaso').textContent = 'Ronda 2 · ahora con candado post-cuántico';
    publicar();
    if (G.bots) llegarBots(Math.min(G.bots, 12));
  }

  /* ---------- cierre ---------- */
  function cierre() {
    $('fReal').textContent = (G.red
      ? `Todo el tráfico de esta demostración pasó por ${G.destino}, un servidor MQTT público. Cifrado real en cada celular; lo único simulado es el oráculo de Shor (experimento E4). `
      : 'Ronda local con participantes de práctica. Lo único simulado es el oráculo de Shor (experimento E4). ')
      + 'Fuentes: Gidney (2025) arXiv:2505.15917 · NIST IR 8547 (2026) · Cloudflare (2026) · Signal SPQR (2025) · Apple PQ3 (2024) · Europol (2024).';
    $('fZ').textContent = Z;
    $('final').hidden = false;
  }

  /* ---------- práctica (plan B sin internet) ---------- */
  const BOTS = [
    ['Valeria', 'Repetí un curso y mis papás no saben', 10, 'SM-A546E', 'Android 14', 'Chrome 131'], ['Diego', 'Copié en la PC2 de Física', 3, '', 'iPhone · iOS 18', 'Safari'],
    ['Camila', 'Estoy buscando otro trabajo', 2, 'SM-S918B', 'Android 15', 'Samsung Internet'], ['Mateo', 'Mi diagnóstico médico es reservado', 10, 'Redmi Note 13', 'Android 14', 'Brave'],
    ['Lucía', 'Me gusta alguien de este salón', 4, '', 'iPhone · iOS 17', 'Safari'], ['Sebastián', 'Voy a renunciar en marzo', 3, 'moto g84', 'Android 14', 'Chrome 131'],
    ['Daniela', 'Le debo plata a medio salón', 10, 'CPH2591', 'Android 14', 'Chrome 130'], ['Joaquín', 'No leí nada para hoy', 2, '', 'iPhone · iOS 18', 'Safari'],
    ['Fernanda', 'Tengo una segunda cuenta de Instagram', 4, 'Pixel 8', 'Android 15', 'Chrome 131'], ['Rodrigo', 'El TB2 lo terminé a las 4 a. m.', 2, 'SM-A156M', 'Android 14', 'Chrome 131'],
    ['Ximena', 'Sé quién rompió el proyector', 10, '', 'iPhone · iOS 17', 'Safari'], ['Gabriel', 'Mi contraseña tiene el nombre de mi perro', 4, 'Infinix X6837', 'Android 13', 'Chrome 129']
  ];
  function llegarBots(k) {
    for (let i = 0; i < k; i++) {
      const j = (G.ronda === 1 ? G.bots + i : i) % BOTS.length;
      const [n, t, x, mo, so, nav] = BOTS[j];
      const huella = { modelo: mo, so, nav, pantalla: so.startsWith('iPhone') ? '390 × 844 @3x' : '412 × 915 @2.6x', bateria: (18 + (j * 37) % 80) + ' %', red: ['4g', 'wifi', '4g', '3g'][j % 4], idioma: 'es-PE', zona: 'America/Lima', cpu: so.startsWith('iPhone') ? '' : '8 núcleos', ram: so.startsWith('iPhone') ? '' : (j % 2 ? '8 GB' : '4 GB'), tema: j % 3 ? 'oscuro' : 'claro', postura: ['en la mano', 'sobre la mesa · boca arriba', 'en la mano', 'quieto · inclinado'][j % 4], tecleo: `${(6 + (j * 7) % 15)}.${j % 10} s · ${(j * 5) % 9} borrados · pausa ${1 + j % 4}.${(j * 3) % 10} s`, hid: (0x1f3a5c7e + j * 0x9e3779b1 >>> 0).toString(16).padStart(8, '0').replace(/(.{4})/, '$1 ') + ' ' + (0xb1d3 ^ j * 4099).toString(16).padStart(4, '0') };
      setTimeout(async () => {
        const paquete = G.ronda === 1 ? await sellarClasico(t, rx.publicas) : await sellarHibrido(t, rx.publicas);
        capturar({ id: 'bot' + j, nombre: n, equipo: so + ' · ' + nav, huella, x, modo: G.ronda === 1 ? 'c' : 'h', paquete }, true);
      }, 250 + i * (350 + Math.random() * 450));
    }
    if (G.ronda === 1) G.bots += k;
  }

  /* ---------- QR ---------- */
  function urlCelular() {
    const base = location.origin + location.pathname;
    const extra = urlBroker ? '&u=' + encodeURIComponent(urlBroker) : G.red ? '&b=' + G.red.indice : '';
    return `${base}#s=${sala}${extra}`;
  }
  async function mostrarQR() {
    if (G.fase !== 'captura') return;
    const url = urlCelular();
    const { renderSVG } = await import('../lib/uqr_0.1.3.js');
    $('qr').innerHTML = renderSVG(url, { border: 1 });
    $('qrUrl').textContent = url.replace(/^https?:\/\//, '');
    const avisos = [];
    if (!G.red) avisos.push('Sin servidor público: solo funciona la práctica (B).');
    if (/localhost|127\.0\.0\.1|^file:/.test(location.href) && !urlBroker) avisos.push('Dirección local: abre la versión publicada para los celulares.');
    $('qrAviso').hidden = !avisos.length; $('qrAviso').textContent = avisos.join(' ');
    $('lobby').hidden = false;
  }
  function cerrarQR() { $('lobby').hidden = true; }
  function publicar() { G.red?.send('estado', { fase: G.fase, ronda: G.ronda, libre: !!G.libre }, { retener: true, qos: 1 }); }

  /* ---------- controles ---------- */
  $('btnQR').addEventListener('click', () => $('lobby').hidden ? mostrarQR() : cerrarQR());
  $('cerrarQR').addEventListener('click', cerrarQR);
  $('lobby').addEventListener('click', e => { if (e.target === $('lobby')) cerrarQR(); });
  $('cerrarFinal').addEventListener('click', () => { $('final').hidden = true; });
  $('btnReset').addEventListener('click', () => { if (confirm('¿Reiniciar? Se borra todo.')) { G.red?.limpiar('estado'); location.reload(); } });
  addEventListener('keydown', e => {
    if (e.target.matches('input,select,textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'q') $('lobby').hidden ? mostrarQR() : cerrarQR();
    else if (k === 'escape') { cerrarQR(); $('final').hidden = true; $('resumen').hidden = true; }
    else if (k === 'm') minuto();
    else if (k === ' ') { e.preventDefault(); qday(); }
    else if (k === '2') ronda2();
    else if (k === 'f') cierre();
    else if (k === 'b' && G.fase === 'captura') llegarBots(6);
  });
  alto();

  /* ---------- red ---------- */
  const srv = $('srv');
  try {
    G.red = await abrirSala(sala, { url: urlBroker });
    G.destino = urlBroker ? new URL(urlBroker).host : new URL(G.red.servidor.url).host;
    srv.textContent = G.destino + ' (público)'; srv.className = 'srv ok';
    $('recTxt').textContent = 'capturando tráfico · ' + G.destino;
    G.red.alCambiar(ok => { srv.className = 'srv ' + (ok ? 'ok' : 'mal'); });
    G.red.send('llaves', rx.publicas, { retener: true, qos: 1 });
    publicar();
    G.red.on('sec', d => {
      if (d && typeof d.id === 'string' && /^[a-z0-9]{6,16}$/.test(d.id) && d.paquete && typeof d.paquete === 'object') capturar(d);
    });
    G.red.on('tel', d => {
      if (!d || typeof d.id !== 'string') return;
      const f = G.porId.get(d.id + ':' + G.ronda);
      if (f) vivo(f, d);
    });
  } catch (e) {
    console.error(e);
    srv.textContent = 'sin servidor público · modo práctica'; srv.className = 'srv mal';
    $('recTxt').textContent = 'modo práctica (sin red)';
  }
  mostrarQR();
}

/* =================================================================== */
/* ============================ CELULAR ============================== */
/* =================================================================== */
async function huellaDe() {
  const ua = navigator.userAgent, h = {};
  h.so = /iPhone/.test(ua) ? 'iPhone · iOS ' + ((ua.match(/OS (\d+)_(\d+)/) || []).slice(1).join('.'))
    : /iPad/.test(ua) ? 'iPad' : /Android ([\d.]+)/.test(ua) ? 'Android ' + ua.match(/Android ([\d.]+)/)[1]
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  try {
    const d = await navigator.userAgentData?.getHighEntropyValues?.(['model', 'platformVersion', 'fullVersionList']);
    if (d?.model) h.modelo = d.model;
    if (d?.platformVersion && /Android/.test(h.so)) h.so = 'Android ' + d.platformVersion.split('.')[0];
    const b = d?.fullVersionList?.find(x => !/Not|Chromium/.test(x.brand));
    if (b) h.nav = b.brand.replace('Google ', '') + ' ' + b.version.split('.')[0];
  } catch {}
  if (!h.nav) h.nav = navigator.brave ? 'Brave' : /EdgA?\//.test(ua) ? 'Edge' : /SamsungBrowser\/(\d+)/.test(ua) ? 'Samsung Internet ' + RegExp.$1
    : /CriOS\/(\d+)/.test(ua) ? 'Chrome ' + RegExp.$1 : /Chrome\/(\d+)/.test(ua) ? 'Chrome ' + RegExp.$1
    : /FxiOS|Firefox\/(\d+)/.test(ua) ? 'Firefox' : /Version\/(\d+).*Safari/.test(ua) ? 'Safari ' + RegExp.$1 : '';
  if (navigator.brave && !/Brave/.test(h.nav)) h.nav = 'Brave';
  h.pantalla = `${screen.width} × ${screen.height} @${Math.round(devicePixelRatio * 10) / 10}x`;
  try { const bt = await navigator.getBattery?.(); if (bt) h.bateria = Math.round(bt.level * 100) + ' %' + (bt.charging ? ' · cargando' : ''); } catch {}
  const c = navigator.connection;
  if (c?.type && c.type !== 'unknown') h.red = c.type === 'cellular' ? 'datos móviles' : c.type;
  else if (c?.effectiveType) h.red = c.effectiveType + (c.downlink ? ' · ~' + c.downlink + ' Mbps' : '');
  h.idioma = navigator.language || '';
  try { h.zona = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
  if (navigator.hardwareConcurrency) h.cpu = navigator.hardwareConcurrency + ' núcleos';
  if (navigator.deviceMemory) h.ram = navigator.deviceMemory + ' GB';
  h.tema = matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
  for (const k in h) h[k] = String(h[k]).slice(0, 34);
  try {
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(h) + navigator.userAgent)));
    h.hid = hex(d.slice(0, 6)).match(/.{4}/g).join(' ');
  } catch {}
  return h;
}

async function equipoDe() {
  const ua = navigator.userAgent;
  let so = /iPhone/.test(ua) ? 'iPhone · iOS ' + ((ua.match(/OS (\d+)_/) || [])[1] || '')
    : /iPad/.test(ua) ? 'iPad'
    : /Android ([\d.]+)/.test(ua) ? 'Android ' + ua.match(/Android ([\d.]+)/)[1].split('.')[0]
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'equipo';
  try {
    const h = await navigator.userAgentData?.getHighEntropyValues?.(['model', 'platformVersion']);
    if (h?.model) so = h.model + ' · ' + so;
  } catch {}
  const nav = navigator.brave ? 'Brave' : /EdgA?\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /OPR\//.test(ua) ? 'Opera' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'navegador';
  return (so.trim() + ' · ' + nav).slice(0, 40);
}

async function modoCelular(sala) {
  document.body.classList.add('modoCel');
  $('cel').hidden = false;
  $('celSala').textContent = 'Sala ' + sala;
  const red$ = $('celRed');
  const estadoRed = (t, cl = '') => { red$.textContent = t; red$.className = 'celRed ' + cl; };
  if (!sala) return estadoRed('Falta el código de sala. Vuelve a escanear el QR.', 'mal');
  if (!window.isSecureContext && !/localhost|127\.0\.0\.1/.test(location.hostname)) return estadoRed('Abre el enlace con https.', 'mal');
  if (!(await soportaX25519())) return estadoRed('Tu navegador no soporta X25519. Actualiza Chrome o Safari.', 'mal');

  let id = leer('cosecha-id-' + sala);
  if (!id) { id = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join(''); guardar('cosecha-id-' + sala, id); }
  const M = { llaves: null, ronda: 1, fase: 'captura', secreto: {}, x: {}, enviado: {}, equipo: await equipoDe(), huella: await huellaDe(), nombre: leer('cosecha-nom-' + sala) || '' };
  M.borrado = {};
  for (const r of [1, 2]) { M.enviado[r] = leer(`cosecha-env-${sala}-${r}`) === '1'; M.secreto[r] = leer(`cosecha-sec-${sala}-${r}`) || ''; M.borrado[r] = leer(`cosecha-bor-${sala}-${r}`) || ''; }
  $('cNombre').value = M.nombre;

  let R;
  try {
    const b = P.get('b'), u = P.get('u');
    R = await abrirSala(sala, { indice: b !== null && SERVIDORES[+b] ? +b : null, url: u || null });
  } catch (e) {
    console.error(e);
    return estadoRed('No se pudo conectar. Prueba con datos móviles y vuelve a escanear.', 'mal');
  }
  const destino = () => { try { return new URL(R.servidor.url).host; } catch { return R.servidor.nombre; } };
  estadoRed('Conectado · ' + destino(), 'ok');
  R.alCambiar(ok => estadoRed(ok ? 'Conectado · ' + destino() : 'Reconectando…', ok ? 'ok' : 'mal'));

  /* ---------- lo que la página lee sin pedir permiso ---------- */
  // Tecleo: ritmo, pausas y lo que se borró antes de enviar (cualquier formulario web puede hacerlo).
  const T = {};
  const reiniciarT = () => Object.assign(T, { t0: 0, tUlt: 0, pausa: 0, del: 0, prev: '', runs: [], run: null });
  reiniciarT();
  const ta = $('cSecreto');
  ta.addEventListener('input', () => {
    const now = performance.now(), v = ta.value, p = T.prev;
    if (!T.t0) T.t0 = now;
    if (T.tUlt) T.pausa = Math.max(T.pausa, now - T.tUlt);
    T.tUlt = now;
    if (v.length < p.length) {
      let i = 0; while (i < v.length && v[i] === p[i]) i++;
      let j = 0; while (j < v.length - i && v[v.length - 1 - j] === p[p.length - 1 - j]) j++;
      const r = p.slice(i, p.length - j);
      T.del++;
      if (T.run && i + r.length === T.run.pos) { T.run.txt = r + T.run.txt; T.run.pos = i; }
      else if (T.run && i === T.run.pos) T.run.txt += r;
      else { if (T.run) T.runs.push(T.run.txt); T.run = { pos: i, txt: r }; }
    }
    T.prev = v;
  });
  const borradoDe = final => [...T.runs, T.run?.txt || ''].map(x => x.replace(/\s+/g, ' ').trim())
    .filter(x => x.length >= 4 && !final.includes(x)).join(' / ').slice(0, 60);
  const tecleoDe = () => T.t0 ? `${((T.tUlt - T.t0) / 1000).toFixed(1)} s · ${T.del} ${T.del === 1 ? 'borrado' : 'borrados'} · pausa ${(T.pausa / 1000).toFixed(1)} s` : '';

  // Sensores: Android entrega el acelerómetro sin pedir permiso (iPhone sí lo pide; ahí no se usa).
  const S = { postura: '', movs: 0, mesa: null, salidas: [], fueraDesde: 0, batSal: null, batEnvio: null, bt: null };
  navigator.getBattery?.().then(b => { S.bt = b; b.addEventListener?.('levelchange', () => { telemetria(); pintarRastro(); }); }).catch(() => {});
  const bat = () => S.bt ? Math.round(S.bt.level * 100) : null;
  const pideIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if ('DeviceMotionEvent' in window && !pideIOS) {
    const mags = []; let ult = 0;
    addEventListener('devicemotion', e => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null) return;
      mags.push(Math.hypot(a.x, a.y, a.z)); if (mags.length > 30) mags.shift();
      const now = performance.now(); if (now - ult < 400 || mags.length < 8) return; ult = now;
      const m = mags.reduce((t, v) => t + v, 0) / mags.length, varz = mags.reduce((t, v) => t + (v - m) ** 2, 0) / mags.length;
      const quieto = varz < .004, plano = Math.abs(a.z) > 9.2;
      const p = quieto && plano ? (a.z > 0 ? 'sobre la mesa · boca arriba' : 'sobre la mesa · boca abajo')
        : quieto ? 'quieto · inclinado' : varz > 2 ? 'en movimiento' : 'en la mano';
      const mesa = p.startsWith('sobre');
      if (S.mesa === true && !mesa) S.movs++;
      S.mesa = mesa;
      if (p !== S.postura) { S.postura = p; telemetria(); pintarRastro(); }
    });
  }
  let telUlt = 0, telPend = null;
  function telemetria(extra = null) {
    if (!M.enviado[M.ronda]) return;
    const enviar = () => { telUlt = Date.now(); R.send('tel', { id, est: S.postura, bat: bat(), movs: S.movs, fuera: document.hidden, ...(extra || {}) }, { qos: 0 }); };
    if (extra) return enviar();
    clearTimeout(telPend);
    const falta = 1200 - (Date.now() - telUlt);
    falta <= 0 ? enviar() : (telPend = setTimeout(enviar, falta));
  }
  setInterval(() => { if (!document.hidden) telemetria(); }, 7000);
  document.addEventListener('visibilitychange', () => {
    if (!M.enviado[M.ronda]) return;
    if (document.hidden) { S.fueraDesde = Date.now(); S.batSal = bat(); telemetria({ fuera: true }); }
    else if (S.fueraDesde) {
      const o = { sal: hora(new Date(S.fueraDesde)), vol: hora(new Date()), ms: Date.now() - S.fueraDesde, b0: S.batSal, b1: bat() };
      S.salidas.push(o); S.fueraDesde = 0;
      telemetria({ fuera: false, volvio: o });
      pintarRastro();
    }
  });
  function pintarRastro() {
    const dl = $('aRastro'); dl.innerHTML = '';
    const pares = [];
    if (S.postura) pares.push(['Posición', S.postura]);
    if (S.movs) pares.push(['Levantaste el celular', S.movs + (S.movs === 1 ? ' vez' : ' veces')]);
    for (const o of S.salidas.slice(-3)) pares.push(['Saliste', `${o.sal} → volviste ${o.vol} · ${seg(o.ms)}`]);
    if (S.batEnvio !== null && bat() !== null) pares.push(['Batería', `${S.batEnvio} % al enviar → ${bat()} % ahora`]);
    for (const [a, b] of pares) {
      const dt = document.createElement('dt'); dt.textContent = a;
      const dd = document.createElement('dd'); dd.textContent = b;
      dl.append(dt, dd);
    }
    $('aRastroTit').hidden = !pares.length;
  }

  function vista(cual) { for (const v of ['fSecreto', 'cListo', 'cVer']) $(v).hidden = v !== cual; }
  function pintarForm() {
    const r2 = M.ronda === 2;
    $('cRonda').textContent = r2 ? 'Ronda 2 · candado post-cuántico (X25519 + ML-KEM-768)' : 'Ronda 1';
    $('cRonda').className = 'ronda' + (r2 ? ' pq' : '');
    $('cEnviar').textContent = r2 ? 'Cifrar con ML-KEM y enviar 🔒' : 'Cifrar y enviar 🔒';
    $('cEnviar').className = 'btn grande' + (r2 ? ' verde' : '');
    $('cEnviar').disabled = !M.llaves;
    $('cSecreto').value = ''; reiniciarT();
  }
  function decidir() {
    if (M.fase === 'captura' && !M.enviado[M.ronda]) { pintarForm(); vista('fSecreto'); }
    else if (M.enviado[M.ronda] && $('cVer').hidden) vista('cListo');
  }

  R.on('llaves', d => {
    try { if (deB64(d.x).length === 32 && deB64(d.kem).length === 1184) { M.llaves = d; $('cEnviar').disabled = false; } } catch {}
  });
  R.on('estado', d => {
    if (!d || ![1, 2].includes(d.ronda)) return;
    const cambio = d.ronda !== M.ronda;
    M.fase = d.fase; M.ronda = d.ronda;
    if (cambio) { $('lAlerta').hidden = true; $('cVer').hidden = true; document.body.classList.remove('leido', 'qday'); }
    $('cLibre').hidden = !(d.libre && M.fase === 'captura' && M.enviado[M.ronda]);
    if (d.libre && M.enviado[M.ronda]) navigator.vibrate?.(50);
    if (M.fase === 'qday' && M.enviado[M.ronda] && $('cVer').hidden) { document.body.classList.add('qday'); navigator.vibrate?.([40, 120, 40]); }
    decidir();
  });
  R.on('cap/' + id, d => { if (d?.ronda === M.ronda) alerta(d); });
  R.on('ver/' + id, d => { if (d?.ronda === M.ronda) veredicto(d); });

  $('fSecreto').addEventListener('submit', async e => {
    e.preventDefault();
    const n = $('cNombre').value.trim(), s = $('cSecreto').value.trim();
    const x = +(document.querySelector('input[name="x"]:checked')?.value || 10);
    M.huella = await huellaDe();
    if (S.postura) M.huella.postura = S.postura;
    const tc = tecleoDe(); if (tc) M.huella.tecleo = tc;
    if (!n || !s || !M.llaves || M.enviado[M.ronda]) return;
    $('cEnviar').disabled = true; $('cEnviar').textContent = 'Cifrando…';
    M.nombre = n.slice(0, 16); guardar('cosecha-nom-' + sala, M.nombre);
    const r = M.ronda, texto = s.slice(0, 70), borrado = borradoDe(texto);
    const carga = JSON.stringify(borrado ? { s: texto, b: borrado } : { s: texto });
    const paquete = r === 1 ? await sellarClasico(carga, M.llaves) : await sellarHibrido(carga, M.llaves);
    R.send('sec', { id, nombre: M.nombre, equipo: M.equipo, huella: M.huella, x, ronda: r, modo: r === 1 ? 'c' : 'h', paquete }, { qos: 1 });
    M.enviado[r] = true; M.secreto[r] = texto; M.x[r] = x;
    guardar(`cosecha-env-${sala}-${r}`, '1'); guardar(`cosecha-sec-${sala}-${r}`, texto); guardar(`cosecha-bor-${sala}-${r}`, borrado);
    M.borrado[r] = borrado; S.batEnvio = bat(); S.salidas = []; S.movs = 0;
    setTimeout(() => telemetria({}), 600);
    $('lTxt').textContent = (r === 1 ? 'X25519 + AES-256-GCM' : 'X25519 + ML-KEM-768 + AES-256-GCM') + ', calculado en tu celular.';
    $('cListo').className = 'listo' + (r === 2 ? ' pq' : '');
    $('lAlerta').hidden = true;
    vista('cListo');
    navigator.vibrate?.(30);
  });

  function alerta(d) {
    $('aHora').textContent = `${d.hora} · ${d.fecha}`;
    const dl = $('aHuella'); dl.innerHTML = '';
    for (const [k, t] of ETIQUETAS) {
      if (!M.huella[k]) continue;
      const dt = document.createElement('dt'); dt.textContent = t;
      const dd = document.createElement('dd'); dd.textContent = M.huella[k];
      dl.append(dt, dd);
    }
    $('aNombre').textContent = M.nombre;
    $('aDestino').textContent = d.destino + ' · servidor público';
    $('aBytes').textContent = num(d.bytes) + ' bytes';
    $('aHex').textContent = d.hexa + '…';
    pintarRastro();
    const a = $('lAlerta'); a.hidden = false;
    gs?.fromTo(a, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .5, delay: .6 });
    navigator.vibrate?.([30, 60, 30]);
  }

  function veredicto(d) {
    const v = $('cVer'); v.className = 'ver ' + d.res;
    document.body.classList.remove('qday');
    document.body.classList.toggle('leido', d.res === 'leido');
    const s = M.secreto[d.ronda] || '';
    $('vAnio').textContent = `${d.z} · Q-Day`;
    const q = $('vSecreto'), bo = $('vBorrado'), bor = M.borrado[d.ronda] || '';
    bo.hidden = !(bor && d.res !== 'sellado');
    $('vBorTxt').textContent = '“' + bor + '”';
    $('cLibre').hidden = true;
    if (d.res === 'leido') {
      $('vTit').textContent = 'Tu secreto está en la pantalla';
      q.hidden = false; q.textContent = '“' + s + '”';
      const yo = [M.huella.modelo, M.huella.so, M.huella.bateria && 'batería ' + M.huella.bateria].filter(Boolean).join(' · ');
      $('vTxt').textContent = `Capturado el ${d.fecha} a las ${d.hora} desde tu ${yo || 'celular'}. Descifrado en ${d.z}. Pediste que siguiera secreto ${xTxt(d.x)}.`;
      navigator.vibrate?.([250, 90, 250, 90, 500]);
    } else if (d.res === 'caduco') {
      $('vTit').textContent = 'Lo descifraron, pero ya no importaba';
      q.hidden = false; q.textContent = '“' + s + '”';
      $('vTxt').textContent = `Pediste ${xTxt(d.x)}. En ${d.z} ya había caducado. Por eso en Mosca importa la x.`;
      navigator.vibrate?.(120);
    } else {
      $('vTit').textContent = 'Sigue sellado';
      q.hidden = true;
      $('vTxt').textContent = `Mismo ataque, mismo año. Con ML-KEM-768 el contenido no se pudo descifrar.`;
      navigator.vibrate?.(60);
    }
    vista('cVer');
  }
}
