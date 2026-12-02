import { crearReceptor, cifrar, bytesSobre, abrirLegitimo, ataqueCuantico, hex, b64, deB64 } from './cripto.js';

// Cuando la página esté publicada (GitHub Pages), poner aquí su dirección para el QR.
const URL_PUBLICA = 'https://yeremivr.github.io/boveda-2036/';
const APP_ID = 'upc-cripto-g5-boveda-2036';
const A0 = 2026;
const SPAN = 29; // eje de Mosca: 2026 a 2055 (deja espacio a las etiquetas)

// Inventario del TB2 (Tabla 1): x = años de protección, y = años de migración
const SISTEMAS = [
  ['S01', 'Portal web y API', 10, 2, true], ['S02', 'VPN sede–datos', 15, 4, true],
  ['S03', 'Correo cifrado', 20, 5, true], ['S04', 'Respaldos nube', 20, 3, true],
  ['S05', 'Base de datos', 10, 1, false], ['S06', 'Firma documentos', 20, 5, true],
  ['S07', 'Firma de código', 10, 4, true], ['S08', 'SSH admin', 5, 1, true],
  ['S09', 'Tokens app', 1, 2, true], ['S10', 'Registros', 10, 1, false]
];
const EJEMPLOS = [
  ['Ana', 'La clave del wifi es Lima2026'], ['CISO', 'Los respaldos siguen con RSA-2048'],
  ['Luis', 'Me gusta alguien de este salón'], ['Legal', 'El contrato es secreto hasta 2046'],
  ['Banco', 'Tarjeta 4111 vence en 2031'], ['Grupo 5', 'Nos amanecimos haciendo el TB2']
];
const PROHIBIDAS = ['conchatumadre', 'ctm', 'csm', 'puta', 'mierda', 'idiota', 'estupid', 'estúpid', 'imbecil', 'imbécil', 'cojud', 'huevon', 'huevón', 'pendej', 'marica', 'carajo'];
const limpiar = (s, n) => {
  let t = String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
  for (const w of PROHIBIDAS) t = t.replace(new RegExp(w + '\\w*', 'gi'), '***');
  return t;
};
const $ = id => document.getElementById(id);
const num = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const esperar = ms => new Promise(r => setTimeout(r, ms));
const gs = window.gsap;

if (location.hash.startsWith('#enviar')) modoCelular(decodeURIComponent(location.hash.split('=')[1] || '').toUpperCase());
else modoPantalla();

async function soportaX25519() {
  try { await crypto.subtle.generateKey({ name: 'X25519' }, false, ['deriveBits']); return true; } catch { return false; }
}

/* =================== PANTALLA =================== */
async function modoPantalla() {
  $('pantalla').hidden = false;
  if (!(await soportaX25519())) {
    $('vacio').querySelector('p').textContent = 'Este navegador no soporta X25519 en WebCrypto. Usa Chrome, Edge, Firefox o Safari actualizados.';
    return;
  }
  const rx = await crearReceptor();
  const sobres = [];
  let z = 10, anio = A0, atacado = false, room = null;
  const crqc = () => A0 + z;

  /* ---------- Mosca ---------- */
  const filas = SISTEMAS.map(([id, nom, x, y, shor]) => {
    const f = document.createElement('div');
    f.className = 'fila';
    f.innerHTML = `<div class="nom"><b>${id}</b>${nom}</div><div class="pista2"><div class="bar" style="width:${(x + y) / SPAN * 100}%"><span>x+y = ${x + y}</span></div></div>`;
    $('mosca').appendChild(f);
    return { f, x, y, shor };
  });
  const lineas = document.createElement('div');
  lineas.className = 'lineas';
  lineas.innerHTML = '<div class="v" id="vCrqc"><em></em></div><div class="v hoy" id="vHoy"><em>hoy</em></div>';
  $('mosca').appendChild(lineas);
  const eje = $('eje');
  eje.style.cssText = 'position:relative;display:block;height:14px';
  for (let a = A0; a <= A0 + SPAN; a += 5) {
    const s = document.createElement('span');
    s.textContent = a;
    s.style.cssText = `position:absolute;left:${(a - A0) / SPAN * 100}%;transform:translateX(-50%)`;
    eje.appendChild(s);
  }
  function pintarMosca() {
    let n = 0;
    for (const r of filas) {
      const riesgo = r.shor && r.x + r.y > z;
      r.f.className = 'fila ' + (!r.shor ? 'na' : riesgo ? 'riesgo' : 'ok');
      if (riesgo) n++;
    }
    $('enRiesgo').textContent = n;
    $('vCrqc').style.left = (z / SPAN * 100) + '%';
    $('vCrqc').querySelector('em').textContent = `CRQC ${crqc()}`;
    $('vHoy').style.left = ((anio - A0) / SPAN * 100) + '%';
    $('crqcTxt').textContent = `CRQC en ${crqc()} · z = ${z}`;
  }

  /* ---------- Tiempo ---------- */
  function setAnio(v) {
    anio = v;
    const sl = $('slider');
    sl.value = v;
    sl.style.setProperty('--p', ((v - A0) / (sl.max - A0) * 100) + '%');
    $('anio').textContent = v;
    $('anio').classList.toggle('tarde', v >= crqc());
    pintarMosca();
    if (v >= crqc() && !atacado) momentoCuantico();
    if (v < crqc() && atacado) volverASellar();
  }
  $('slider').addEventListener('input', e => setAnio(+e.target.value));
  document.querySelectorAll('.z').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.z').forEach(o => o.classList.toggle('on', o === b));
    z = +b.dataset.z;
    setAnio(anio);
  }));
  let viaje = null;
  $('btnViajar').addEventListener('click', () => {
    viaje?.kill();
    const o = { v: anio };
    viaje = gs.to(o, { v: crqc(), duration: Math.max(1, (crqc() - anio) * 0.28), ease: 'power1.in', onUpdate: () => { if (Math.round(o.v) !== anio) setAnio(Math.round(o.v)); } });
  });
  $('btnReset').addEventListener('click', () => { viaje?.kill(); setAnio(A0); });

  /* ---------- Sobres ---------- */
  const valido = p => {
    try {
      const L = s => deB64(s).length;
      return L(p.clasico.e) === 32 && L(p.clasico.iv) === 12 && L(p.clasico.c) <= 400 &&
        L(p.hibrido.e) === 32 && L(p.hibrido.kem) === 1088 && L(p.hibrido.iv) === 12 && L(p.hibrido.c) <= 400;
    } catch { return false; }
  };
  async function agregarSobre(alias, paquete, origen) {
    if (!valido(paquete)) return;
    let traza;
    try { traza = await abrirLegitimo(paquete, rx); } catch { return; } // sobre adulterado: se descarta
    if (traza.t1 !== traza.t2) return;
    const s = { id: sobres.length, alias: limpiar(alias, 16) || 'Anónimo', texto: limpiar(traza.t1, 60), paquete, traza, bytes: bytesSobre(paquete), origen, ataque: null };
    s.el = crearTarjeta(s);
    sobres.push(s);
    $('vacio').hidden = true;
    $('tarjetas').prepend(s.el);
    gs.from(s.el, { y: -16, opacity: 0, scale: .96, duration: .45, ease: 'back.out(2)' });
    contar();
    if (atacado) atacar(s);
  }
  function contar() {
    const vivos = sobres.filter(s => !s.quitado);
    const kb = vivos.reduce((t, s) => t + s.bytes.clasico + s.bytes.hibrido, 0) / 1024;
    $('contador').textContent = `${vivos.length} sobre${vivos.length === 1 ? '' : 's'} capturado${vivos.length === 1 ? '' : 's'} · ${kb.toFixed(1).replace('.', ',')} KB`;
    $('vacio').hidden = vivos.length > 0;
  }
  const MAXB = 1300;
  function crearTarjeta(s) {
    const el = document.createElement('div');
    el.className = 'sobre';
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.innerHTML = `
      <div class="quien"><span class="al"></span><small>${s.origen}</small></div>
      <div class="cand hoy"><span class="tag">HOY · X25519</span><div class="barra"><i style="width:${s.bytes.clasico / MAXB * 100}%"></i></div><div class="cont"></div></div>
      <div class="cand pq"><span class="tag">PQC · ML-KEM-768</span><div class="barra"><i style="width:${s.bytes.hibrido / MAXB * 100}%"></i></div><div class="cont"></div></div>
      <button class="quitar" title="Quitar este sobre" aria-label="Quitar">✕</button>`;
    el.querySelector('.al').textContent = s.alias;
    sellar(s, el);
    el.addEventListener('click', e => {
      if (e.target.closest('.quitar')) { s.quitado = true; el.remove(); contar(); return; }
      abrirRX(s);
    });
    el.addEventListener('keydown', e => { if (e.key === 'Enter') abrirRX(s); });
    return el;
  }
  function sellar(s, el = s.el) {
    const [a, b] = el.querySelectorAll('.cand');
    a.className = 'cand hoy'; b.className = 'cand pq';
    a.querySelector('.cont').textContent = `🔒 ${hex(deB64(s.paquete.clasico.c), 10)} · ${s.bytes.clasico} B`;
    b.querySelector('.cont').textContent = `🔒 ${hex(deB64(s.paquete.hibrido.kem), 10)} · ${s.bytes.hibrido} B`;
    el.classList.remove('expuesto');
  }
  async function revolver(nodo, ms) {
    const fin = performance.now() + ms;
    while (performance.now() < fin) {
      nodo.textContent = hex(crypto.getRandomValues(new Uint8Array(14)));
      await esperar(45);
    }
  }
  async function atacar(s) {
    s.ataque = await ataqueCuantico(s.paquete, () => rx.x.priv);
    if (!atacado) return;
    const [a, b] = s.el.querySelectorAll('.cand');
    await revolver(a.querySelector('.cont'), 700);
    if (!atacado) return;
    a.className = 'cand hoy roto';
    a.querySelector('.cont').textContent = `“${s.texto}”`;
    b.className = 'cand pq sellado';
    b.querySelector('.cont').textContent = `🛡️ Sigue sellado · AES-GCM: ${s.ataque.error}`;
    s.el.classList.add('expuesto');
    gs.fromTo(s.el, { scale: 1.06 }, { scale: 1, duration: .5, ease: 'elastic.out(1,.5)' });
  }
  async function momentoCuantico() {
    atacado = true;
    $('flashAnio').textContent = crqc();
    const f = $('flash');
    f.hidden = false;
    gs.fromTo(f.querySelector('.flashIn'), { scale: .7, opacity: 0 }, { scale: 1, opacity: 1, duration: .6, ease: 'expo.out' });
    await esperar(2300);
    await gs.to(f, { opacity: 0, duration: .35 });
    f.hidden = true; f.style.opacity = '';
    for (const s of sobres.filter(x => !x.quitado)) {
      if (!atacado) break;
      atacar(s);
      await esperar(260);
    }
  }
  function volverASellar() {
    atacado = false;
    sobres.forEach(s => sellar(s));
  }

  $('formLocal').addEventListener('submit', async e => {
    e.preventDefault();
    const t = $('secreto').value.trim();
    if (!t) return $('secreto').focus();
    const { paquete } = await cifrar(t, rx.publicas);
    await agregarSobre($('alias').value, paquete, 'laptop');
    $('secreto').value = '';
  });
  $('btnEjemplos').addEventListener('click', async () => {
    for (const [al, t] of EJEMPLOS) {
      const { paquete } = await cifrar(t, rx.publicas);
      await agregarSobre(al, paquete, 'ejemplo');
      await esperar(180);
    }
  });

  /* ---------- Rayos X ---------- */
  let rxTl = null, rxActual = null;
  function estacion(carril, t, p, valHtml, code, final = false) {
    const d = document.createElement('div');
    d.className = 'est' + (final ? ' final' : '');
    d.innerHTML = `<i class="punto"></i><h4>${t}</h4><p>${p}</p><div class="val">${valHtml}</div><code></code>`;
    d.querySelector('code').textContent = code;
    carril.appendChild(d);
    return d;
  }
  const tam = (b, color) => `<span class="tam" style="color:${color}"><i style="width:${Math.max(4, b / MAXB * 100)}px"></i>${num(b)} B</span>`;
  function abrirRX(s) {
    rxActual = s;
    const T = s.traza, roto = atacado && s.ataque;
    $('rxAlias').textContent = s.alias;
    for (const [id, tipo] of [['carrilA', 'hoy'], ['carrilB', 'pq']]) {
      const c = $(id);
      c.innerHTML = `<span class="titulo">${tipo === 'hoy' ? 'Candado de hoy · X25519 + AES-256' : 'Candado post-cuántico · X25519 + ML-KEM-768 + AES-256'}</span><i class="ficha"></i>`;
      const m = estacion(c, '1 · Tu mensaje', 'El texto se convierte en bytes (UTF-8).',
        `<b>${T.msg.length} B</b> <span class="txt"></span>`, "const mensaje = new TextEncoder().encode(texto)");
      m.querySelector('.txt').textContent = roto ? `“${s.texto}”` : '•••• oculto hasta el CRQC';
      if (tipo === 'hoy') {
        estacion(c, '2 · Acuerdo X25519', 'Celular y laptop calculan el mismo secreto sin enviarlo.',
          `secreto <b>${hex(T.ss1, 10)}</b><br>viaja: llave efímera 32 B`,
          "crypto.subtle.deriveBits({ name: 'X25519', public: llaveLaptop }, efimera, 256)");
        estacion(c, '3 · HKDF-SHA256', 'El secreto se convierte en una llave AES de 256 bits.',
          `llave <b>${hex(T.k1, 10)}</b>`, "crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', info }, secreto, 256)");
        estacion(c, '4 · AES-256-GCM', 'Se cierra el candado: el mensaje queda ilegible.',
          `<b>${hex(deB64(s.paquete.clasico.c), 12)}</b>`, "crypto.subtle.encrypt({ name: 'AES-GCM', iv }, llave, mensaje)");
        estacion(c, '5 · En la red', 'El espía copia el sobre y lo guarda.', tam(s.bytes.clasico, 'var(--cian)'), "room.makeAction('paquete').send(sobre)");
        const f = estacion(c, `6 · ${crqc()}: Shor`, 'Shor calcula la llave privada de X25519.',
          roto ? '' : 'esperando al CRQC…', "const priv = oraculoShor()  // un CRQC real usaría Shor\naes.decrypt(hkdf(X25519(priv, efimera)))  ✔", true);
        if (roto) { const v = f.querySelector('.val'); v.classList.add('roto'); v.textContent = `💥 “${s.texto}”`; } else f.classList.add('espera');
      } else {
        estacion(c, '2 · X25519 + ML-KEM-768', 'Dos secretos: uno de curva elíptica y otro de retículos (FIPS 203).',
          `X25519 <b>${hex(T.ssX, 6)}</b><br>ML-KEM <b>${hex(T.ssK, 6)}</b><br>viaja: 32 B + 1 088 B`,
          "const { cipherText, sharedSecret } = ml_kem768.encapsulate(llavePublicaLaptop)");
        estacion(c, '3 · HKDF-SHA256', 'Mezcla los dos secretos: hay que romper ambos.',
          `llave <b>${hex(T.k2, 10)}</b>`, "hkdf(secretoMLKEM ‖ secretoX25519, 'boveda-hibrido')");
        estacion(c, '4 · AES-256-GCM', 'Mismo candado AES, con una llave mucho más difícil.',
          `<b>${hex(deB64(s.paquete.hibrido.c), 12)}</b>`, "crypto.subtle.encrypt({ name: 'AES-GCM', iv }, llave, mensaje)");
        estacion(c, '5 · En la red', 'Sobre más grande: cuesta bytes, no tiempo.', tam(s.bytes.hibrido, 'var(--verde)'), "room.makeAction('paquete').send(sobre)");
        const f = estacion(c, `6 · ${crqc()}: Shor`, 'Shor rompe X25519, pero no sirve contra ML-KEM.',
          roto ? `🛡️ Sigue sellado<br>AES-GCM: ${s.ataque.error}` : 'esperando al CRQC…',
          "// sin la llave secreta de ML-KEM no hay forma de obtener sharedSecret\naes.decrypt(...)  ✘ OperationError", true);
        if (roto) f.querySelector('.val').classList.add('sellado'); else f.classList.add('espera');
      }
    }
    $('modalRX').hidden = false;
    animarRX();
  }
  function animarRX() {
    rxTl?.kill();
    rxTl = gs.timeline();
    for (const id of ['carrilA', 'carrilB']) {
      const c = $(id), est = c.querySelectorAll('.est');
      est.forEach(e => e.classList.remove('vis'));
      rxTl.fromTo(c.querySelector('.ficha'), { left: '3%' }, { left: '93%', duration: 3, ease: 'none' }, 0);
      est.forEach((e, i) => rxTl.fromTo(e, { opacity: .15, y: 8 }, { opacity: e.classList.contains('espera') ? .45 : 1, y: 0, duration: .35, onStart: () => e.classList.add('vis') }, i * .55));
    }
  }
  $('btnReplay').addEventListener('click', animarRX);
  $('chkCodigo').addEventListener('change', e => document.querySelector('.rx').classList.toggle('conCodigo', e.target.checked));

  /* ---------- Modales ---------- */
  const cerrarModales = () => { document.querySelectorAll('.modal').forEach(m => m.hidden = true); rxTl?.kill(); rxActual = null; };
  document.querySelectorAll('[data-cerrar]').forEach(b => b.addEventListener('click', cerrarModales));
  document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) cerrarModales(); }));
  addEventListener('keydown', e => { if (e.key === 'Escape') cerrarModales(); });

  /* ---------- Sala para celulares (Trystero, P2P) ---------- */
  let codigo = '';
  $('btnSala').addEventListener('click', async () => {
    if (room) return mostrarQR();
    $('btnSala').disabled = true;
    $('btnSala').textContent = 'Abriendo sala…';
    try {
      const { joinRoom, scale } = await import('./lib/trystero_0.27.0.js');
      const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
      codigo = Array.from(crypto.getRandomValues(new Uint8Array(4)), b => abc[b % abc.length]).join('');
      room = joinRoom({ appId: APP_ID, password: codigo, identity: 'none', use: [scale()] }, 'sala-' + codigo);
      const llaves = room.makeAction('llaves');
      const paq = room.makeAction('paquete');
      const pub = { x: b64(rx.publicas.x), kem: b64(rx.publicas.kem) };
      const enviarLlaves = () => Promise.resolve(llaves.send(pub)).catch(() => {});
      const gente = new Set(), envios = new Map();
      const upd = () => { $('salaN').textContent = gente.size; };
      room.onUserJoin(({ userId }) => { gente.add(userId); upd(); enviarLlaves(); });
      room.onUserLeave(({ userId }) => { gente.delete(userId); upd(); });
      setInterval(enviarLlaves, 4000);
      paq.onMessage((d, meta) => {
        const quien = meta?.userId || 'x', ahora = Date.now();
        const lista = (envios.get(quien) || []).filter(t => ahora - t < 60000);
        if (lista.length >= 3) return; // máximo 3 secretos por minuto y persona
        lista.push(ahora); envios.set(quien, lista);
        if (d && typeof d === 'object') agregarSobre(d.alias, d.paquete, 'celular');
      });
      $('salaCod').textContent = codigo;
      $('salaInfo').hidden = false;
      $('btnSala').textContent = '📱 Sala abierta · mostrar QR';
      mostrarQR();
    } catch (err) {
      room = null;
      $('btnSala').textContent = '⚠️ Sin conexión: usa el modo laptop';
      console.error(err);
    } finally { $('btnSala').disabled = false; }
  });
  async function mostrarQR() {
    const base = URL_PUBLICA || (location.origin + location.pathname);
    const url = `${base}#enviar=${codigo}`;
    const { renderSVG } = await import('./lib/uqr_0.1.3.js');
    $('qr').innerHTML = renderSVG(url, { border: 1 });
    $('qrUrl').textContent = url;
    const local = /localhost|127\.0\.0\.1|^file:/.test(base);
    $('qrAviso').hidden = !local;
    $('qrAviso').textContent = 'Esta dirección es local: los celulares necesitarán la versión publicada en internet (GitHub Pages).';
    $('modalQR').hidden = false;
  }

  setAnio(A0);
}

/* =================== CELULAR =================== */
async function modoCelular(codigo) {
  document.body.classList.add('modoCel');
  $('celular').hidden = false;
  const estado = $('celEstado');
  if (!codigo) { estado.textContent = 'Falta el código de sala. Vuelve a escanear el QR.'; return; }
  if (!window.isSecureContext || !(await soportaX25519())) { estado.textContent = 'Tu navegador no soporta la criptografía necesaria. Prueba con Chrome o Safari actualizados.'; return; }
  let publicas = null;
  try {
    const { joinRoom, scale } = await import('./lib/trystero_0.27.0.js');
    const room = joinRoom({ appId: APP_ID, password: codigo, identity: 'none', use: [scale()] }, 'sala-' + codigo);
    const llaves = room.makeAction('llaves');
    const paq = room.makeAction('paquete');
    llaves.onMessage(pub => {
      try {
        const x = deB64(pub.x), kem = deB64(pub.kem);
        if (x.length !== 32 || kem.length !== 1184) return;
        if (!publicas) { estado.textContent = `Conectado a la sala ${codigo} ✔`; estado.classList.add('ok'); $('celBtn').disabled = false; }
        publicas = { x, kem };
      } catch { /* ignorar datos raros */ }
    });
    $('formCel').addEventListener('submit', async e => {
      e.preventDefault();
      const t = $('celSecreto').value.trim();
      if (!t || !publicas) return;
      $('celBtn').disabled = true;
      const { paquete } = await cifrar(t.slice(0, 60), publicas);
      await paq.send({ alias: $('celAlias').value.slice(0, 16), paquete });
      const b = bytesSobre(paquete);
      $('celB1').textContent = b.clasico + ' B';
      $('celB2').textContent = num(b.hibrido) + ' B';
      $('formCel').hidden = true;
      $('celOk').hidden = false;
      $('celSecreto').value = '';
    });
    $('celOtro').addEventListener('click', () => { $('celOk').hidden = true; $('formCel').hidden = false; $('celBtn').disabled = false; });
  } catch (err) {
    estado.textContent = 'No se pudo conectar. Revisa tu internet o usa datos móviles.';
    console.error(err);
  }
}
