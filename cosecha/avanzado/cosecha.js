import { crearReceptor, sellarClasico, sellarHibrido, bytes, valido, shorClasico, shorHibrido, soportaX25519, hex, deB64 } from '../cripto.js';
import { abrirSala, SERVIDORES } from '../red.js';

/* ===== Datos del TB2 (Tabla 1): x = años que el dato debe seguir secreto, y = años de migración ===== */
const SISTEMAS = [
  ['S01', 'Portal web y API', 10, 2, true], ['S02', 'VPN sede–datos', 15, 4, true],
  ['S03', 'Correo cifrado', 20, 5, true], ['S04', 'Respaldos nube', 20, 3, true],
  ['S05', 'Base de datos', 10, 1, false], ['S06', 'Firma documentos', 20, 5, true],
  ['S07', 'Firma de código', 10, 4, true], ['S08', 'SSH admin', 5, 1, true],
  ['S09', 'Tokens app', 1, 2, true], ['S10', 'Registros', 10, 1, false]
];
const JUGABLES = SISTEMAS.filter(s => s[4]); // S05 y S10 no usan clave pública vulnerable
const A0 = 2026, COLS = 16;                  // columnas 2026 … 2041 (z hasta 15)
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

const P = new URLSearchParams(location.hash.slice(1));
if (P.get('s')) modoCelular(P.get('s').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
else modoPantalla();

/* =================================================================== */
/* =========================== PANTALLA ============================== */
/* =================================================================== */
async function modoPantalla() {
  $('pantalla').hidden = false;
  if (!(await soportaX25519())) { $('vacioM').textContent = 'Este navegador no soporta X25519. Usa Chrome, Edge, Firefox o Safari actualizados.'; return; }

  const rx = await crearReceptor();
  const sala = azar(4);
  $('salaCod').textContent = sala;
  const urlBroker = new URLSearchParams(location.search).get('broker'); // solo para pruebas locales

  const G = {
    fase: 'lobby', anio: A0, zModo: '10', z: A0 + 10, vel: 3000,
    gente: new Map(), orden: [], paq: 0, bytes: 0, timer: null, pausa: false, red: null, bots: 0
  };
  const zDe = m => m === '?' ? A0 + 5 + Math.floor(Math.random() * 8) /* 2031–2038 */ : A0 + +m;

  /* ---------- matriz ---------- */
  const grid = $('grid');
  grid.style.setProperty('--n', COLS);
  const hd = ['Persona', 'Sis.', 'Estado'].map((t, i) => {
    const d = document.createElement('div'); d.className = 'hd lft'; d.textContent = t; grid.appendChild(d); return d;
  });
  const hdAnios = [];
  for (let i = 0; i < COLS; i++) {
    const d = document.createElement('div'); d.className = 'hd'; d.textContent = String(A0 + i).slice(2); grid.appendChild(d); hdAnios.push(d);
  }
  hd[0].title = 'Haz clic en un nombre para ocultarlo';

  function alto() {
    const h = grid.parentElement.clientHeight - 28, n = Math.max(1, G.orden.length);
    grid.style.setProperty('--fila', Math.max(11, Math.min(30, Math.floor(h / n) - 3)) + 'px');
  }
  addEventListener('resize', alto);

  function pintarCabecera() {
    hdAnios.forEach((d, i) => {
      const a = A0 + i;
      d.classList.toggle('ahora', G.fase === 'cosecha' && a === G.anio);
      d.classList.toggle('qd', G.fase !== 'lobby' && G.fase !== 'cosecha' && a === G.z);
    });
    const b = $('anio');
    b.textContent = G.anio;
    b.classList.toggle('qd', G.fase === 'qday' || G.fase === 'fin');
    $('zTxt').textContent = G.zModo === '?' && G.fase !== 'qday' && G.fase !== 'fin'
      ? 'Q-Day · z = ? · nadie sabe cuándo' : `Q-Day · z = ${G.z - A0} · ${G.z}`;
  }

  function filaNueva(p) {
    const nom = document.createElement('div');
    nom.className = 'nom nueva';
    nom.textContent = p.nombre;
    if (p.bot) { const s = document.createElement('small'); s.textContent = 'práctica'; nom.appendChild(s); }
    nom.title = 'Clic para ocultar';
    nom.addEventListener('click', () => { p.oculto = !p.oculto; nom.classList.toggle('oculto', p.oculto); });
    const sis = document.createElement('div'); sis.className = 'sis nueva'; sis.textContent = p.sis[0];
    sis.title = `${p.sis[1]} · x = ${p.sis[2]} · y = ${p.sis[3]}`;
    const est = document.createElement('div'); est.className = 'est nueva';
    const celdas = [];
    for (let i = 0; i < COLS; i++) { const c = document.createElement('div'); c.className = 'cel fut'; celdas.push(c); }
    grid.append(nom, sis, est, ...celdas);
    Object.assign(p, { elNom: nom, elEst: est, celdas });
    pintarEstado(p);
  }
  function pintarEstado(p) {
    const e = p.elEst;
    if (p.migListo !== null && G.anio >= p.migListo) { e.className = 'est pq'; e.textContent = `ML-KEM desde ${p.migListo}`; }
    else if (p.migInicio !== null) { e.className = 'est mig'; e.textContent = `migrando → ${p.migListo}`; }
    else { e.className = 'est'; e.textContent = 'clásico'; }
  }

  /* ---------- feed del espía ---------- */
  const feed = $('feed');
  function alFeed(li) { feed.prepend(li); while (feed.children.length > 40) feed.lastChild.remove(); }
  function feedPaquete(p, anio, modo, paquete, b) {
    const li = document.createElement('li');
    const a = document.createElement('span'); a.textContent = anio;
    const t = document.createElement('span');
    const quien = document.createElement('b'); quien.textContent = p.nombre;
    const alg = document.createElement('span'); alg.className = modo === 'h' ? 'pq' : 'x'; alg.textContent = modo === 'h' ? ' ML-KEM ' : ' X25519 ';
    t.append(quien, alg, `${num(b)} B · ${hex(deB64(paquete.c), 6)}…`);
    li.append(a, t);
    alFeed(li);
  }

  /* ---------- participantes ---------- */
  let turno = Math.floor(Math.random() * JUGABLES.length);
  function registrar(id, nombre, bot = false) {
    let p = G.gente.get(id);
    if (!p) {
      if (G.gente.size >= 120) return null;
      const sis = JUGABLES[turno++ % JUGABLES.length];
      p = { id, nombre: limpiar(nombre, 16) || 'Anónimo', sis, bot, migInicio: null, migListo: null, celdas: [], paquetes: new Map(), oculto: false, texto: null };
      G.gente.set(id, p); G.orden.push(p);
      filaNueva(p);
      $('vacioM').hidden = true;
      alto();
      const li = document.createElement('li');
      li.textContent = p.nombre;
      const s = document.createElement('small'); s.textContent = `${sis[0]} · ${sis[1]}`; li.appendChild(s);
      $('cola').prepend(li);
      contarGente();
    }
    if (!bot) G.red?.send('asig/' + id, { sis: p.sis[0], nom: p.sis[1], x: p.sis[2], y: p.sis[3], nombre: p.nombre }, { retener: true, qos: 1 });
    return p;
  }
  function contarGente() { $('nGente').textContent = G.gente.size; $('nCola').textContent = G.gente.size; }

  function migracion(p, inicio) {
    if (p.migInicio !== null || G.fase === 'qday' || G.fase === 'fin') return;
    inicio = Math.max(A0, Math.min(G.anio, +inicio || G.anio));
    p.migInicio = inicio; p.migListo = inicio + p.sis[3];
    pintarEstado(p);
  }

  async function recibirPaquete(p, anio, modo, paquete) {
    if (G.fase !== 'cosecha' || anio !== G.anio || p.paquetes.has(anio)) return;
    if (!valido(paquete, modo)) return;
    const i = anio - A0; if (i < 0 || i >= COLS) return;
    const b = bytes(paquete);
    p.paquetes.set(anio, { modo, paquete });
    G.paq++; G.bytes += b;
    const c = p.celdas[i]; c.className = 'cel ' + modo + ' pop';
    $('nPaq').textContent = num(G.paq);
    $('kb').textContent = (G.bytes / 1024).toFixed(1).replace('.', ',');
    feedPaquete(p, anio, modo, paquete, b);
  }

  /* ---------- tiempo ---------- */
  function publicarEstado() {
    G.red?.send('estado', { fase: G.fase, anio: G.anio, sala }, { retener: true, qos: 1 });
  }
  function marcarFaltas(anio) {
    const i = anio - A0;
    for (const p of G.orden) if (!p.paquetes.has(anio) && p.celdas[i]) p.celdas[i].className = 'cel falta';
  }
  function tic() {
    if (G.pausa || G.fase !== 'cosecha') return;
    G.timer = setTimeout(() => {
      if (G.pausa || G.fase !== 'cosecha') return;
      marcarFaltas(G.anio);
      G.anio++;
      for (const p of G.orden) pintarEstado(p);
      if (G.anio >= G.z) return qday();
      pintarCabecera(); publicarEstado(); bots(); tic();
    }, G.vel);
  }
  function iniciar() {
    if (G.fase === 'lobby') {
      cerrarQR();
      G.fase = 'cosecha'; G.anio = A0; G.z = zDe(G.zModo);
      document.querySelectorAll('.z').forEach(b => b.disabled = true);
      $('btnIniciar').textContent = 'Pausa ❚❚';
      $('espiaEstado').textContent = 'guardando';
      pintarCabecera(); publicarEstado(); bots(); tic();
    } else if (G.fase === 'cosecha') {
      G.pausa = !G.pausa;
      $('btnIniciar').textContent = G.pausa ? 'Continuar ▶' : 'Pausa ❚❚';
      if (!G.pausa) tic(); else clearTimeout(G.timer);
    } else if (G.fase === 'fin') mostrarFinal();
  }

  /* ---------- Q-Day ---------- */
  async function qday() {
    clearTimeout(G.timer);
    G.fase = 'qday';
    pintarCabecera(); publicarEstado();
    $('btnIniciar').disabled = true;
    $('flashAnio').textContent = G.z;
    const f = $('flash'); f.hidden = false;
    gs.fromTo(f.querySelector('.flashIn'), { scale: .7, opacity: 0 }, { scale: 1, opacity: 1, duration: .7, ease: 'expo.out' });
    await esperar(3200);
    await gs.to(f, { opacity: 0, duration: .4 });
    f.hidden = true; f.style.opacity = '';
    $('espiaEstado').textContent = 'descifrando';
    $('espiaNota').textContent = `Shor entrega la llave privada X25519. Cada paquete clásico se abre. ML-KEM no tiene atajo cuántico conocido.`;

    const privX = rx.x.priv, z = G.z;
    const barrido = $('barrido'); barrido.hidden = false;
    const r0 = grid.getBoundingClientRect();
    for (let a = A0; a < z; a++) {
      const i = a - A0, h = hdAnios[i].getBoundingClientRect();
      barrido.style.left = (h.left - r0.left + h.width / 2) + 'px';
      for (const p of G.orden) {
        const q = p.paquetes.get(a); if (!q) continue;
        const c = p.celdas[i];
        if (q.modo === 'c') {
          let texto;
          try { texto = await shorClasico(q.paquete, privX); } catch { c.className = 'cel falta'; continue; }
          const vigente = a + p.sis[2] > z; // Mosca por paquete: ¿el secreto aún vale en el Q-Day?
          q.res = vigente ? 'leido' : 'expirado';
          c.className = 'cel ' + q.res + ' pop';
          if (!p.texto) {
            p.texto = limpiar(texto, 60);
            if (vigente) revelar(p, a);
          }
        } else {
          q.res = 'sellado';
          q.error = await shorHibrido(q.paquete, privX);
          c.className = 'cel sellado pop';
        }
      }
      await esperar(Math.max(260, 2600 / (z - A0)));
    }
    barrido.hidden = true;
    for (const p of G.orden) veredicto(p, z);
    G.fase = 'fin';
    $('btnIniciar').disabled = false;
    $('btnIniciar').textContent = 'Veredicto (F)';
    $('espiaEstado').textContent = 'terminó';
  }
  function revelar(p, anio) {
    const li = document.createElement('li'); li.className = 'rev';
    const n = document.createElement('b'); n.textContent = p.nombre + ' ';
    const q = document.createElement('q'); q.textContent = p.oculto ? '••••••••' : p.texto;
    const s = document.createElement('small'); s.textContent = `${p.sis[0]} ${p.sis[1]} · cosechado en ${anio} · vigente ${p.sis[2]} años`;
    li.append(n, q, s);
    alFeed(li);
  }
  function resumen(p, z) {
    let leidos = 0, expirados = 0, sellados = 0, primero = null, ultimo = null;
    for (const [a, q] of p.paquetes) {
      if (q.res === 'leido') { leidos++; primero = primero === null ? a : Math.min(primero, a); ultimo = ultimo === null ? a : Math.max(ultimo, a); }
      else if (q.res === 'expirado') expirados++;
      else if (q.res === 'sellado') sellados++;
    }
    const migro = p.migListo !== null && p.migListo < z ? p.migListo : null;
    const tipo = leidos === 0 ? 'salvo' : migro ? 'tarde' : 'leido';
    return { leidos, expirados, sellados, primero, ultimo, migro, tipo };
  }
  function veredicto(p, z) {
    p.res = resumen(p, z);
    if (!p.bot) G.red?.send('ver/' + p.id, { z, ...p.res, x: p.sis[2], y: p.sis[3], sis: p.sis[0] }, { retener: true, qos: 1 });
  }

  /* ---------- veredicto en pantalla ---------- */
  function mostrarFinal() {
    const z = G.z, todos = G.orden;
    const exp = todos.filter(p => p.res?.leidos > 0).length;
    let lei = 0, sel = 0;
    todos.forEach(p => { lei += p.res?.leidos || 0; sel += p.res?.sellados || 0; });
    $('fZ').textContent = z;
    $('fSub').textContent = `z = ${z - A0} años · ${todos.length} personas · cada año duró ${G.vel / 1000} s`;
    $('fExp').textContent = `${exp}/${todos.length}`;
    $('fPaq').textContent = num(G.paq);
    $('fLei').textContent = num(lei);
    $('fSel').textContent = num(sel);
    const tb = $('fTabla'); tb.innerHTML = '';
    for (const [id, nom, x, y, shor] of SISTEMAS) {
      const tr = document.createElement('tr');
      const del = todos.filter(p => p.sis[0] === id);
      const e = del.filter(p => p.res?.leidos > 0).length;
      const zz = z - A0, riesgo = shor && x + y > zz;
      const celdas = [
        [`${id} ${nom}`, ''], [x, 'm'], [y, 'm'], [x + y, 'm'],
        [!shor ? 'sin clave pública vulnerable' : riesgo ? `${x + y} > ${zz} · en riesgo` : `${x + y} ≤ ${zz} · a tiempo si migra ya`, !shor ? 'g' : riesgo ? 'r' : 'v'],
        [!shor ? '—' : del.length ? `${e} de ${del.length} leídos` : 'nadie', !del.length ? 'g' : e ? 'r' : 'v']
      ];
      for (const [t, cl] of celdas) { const td = document.createElement('td'); td.textContent = t; if (cl) td.className = cl; tr.appendChild(td); }
      tb.appendChild(tr);
    }
    $('fReal').textContent = G.red
      ? `Esto no fue simulado: todo el tráfico de este juego viajó por ${G.red.servidor.nombre}, un servidor público. Cualquiera en el mundo podía guardarlo, igual que el espía. Solo el oráculo de Shor es simulado, como en el experimento E4.`
      : 'Esta ronda fue local, con participantes de práctica. Solo el oráculo de Shor es simulado, como en el experimento E4.';
    $('final').hidden = false;
  }

  /* ---------- participantes de práctica (plan B sin internet) ---------- */
  const BOTS = [
    ['Valeria', 'Mi contraseña del correo es Valeria.2026'], ['Diego', 'Mi número de cuenta es 191-2847-563'],
    ['Camila', 'Mi diagnóstico médico es confidencial'], ['Mateo', 'El contrato con el proveedor vence en 2040'],
    ['Lucía', 'Me gusta alguien de este salón'], ['Sebastián', 'La clave de la VPN es Sede#Lima'],
    ['Daniela', 'Mi DNI escaneado está en el drive'], ['Joaquín', 'El examen final tiene 5 preguntas'],
    ['Fernanda', 'La llave SSH de producción es id_ed25519'], ['Rodrigo', 'Voy a renunciar en marzo'],
    ['Ximena', 'La fórmula secreta está en el anexo B'], ['Gabriel', 'Mi PIN es 4831']
  ];
  const planBot = new Map();
  $('btnBots').addEventListener('click', () => {
    if (G.fase === 'qday' || G.fase === 'fin') return;
    for (let k = 0; k < 6; k++) {
      const [n, t] = BOTS[G.bots % BOTS.length];
      const id = 'bot' + G.bots++;
      const p = registrar(id, n + (G.bots > BOTS.length ? ' ' + Math.ceil(G.bots / BOTS.length) : ''), true);
      if (!p) break;
      const r = Math.random();
      planBot.set(id, { texto: t, migra: r < .35 ? A0 + Math.floor(Math.random() * 2) : r < .7 ? A0 + 2 + Math.floor(Math.random() * 6) : null });
    }
    if (G.fase === 'cosecha') bots();
  });
  function bots() {
    if (G.fase !== 'cosecha') return;
    const anio = G.anio;
    for (const p of G.orden) {
      if (!p.bot) continue;
      const plan = planBot.get(p.id);
      if (plan.migra !== null && anio >= plan.migra) migracion(p, plan.migra);
      setTimeout(async () => {
        if (G.anio !== anio) return;
        const h = p.migListo !== null && anio >= p.migListo;
        const paquete = h ? await sellarHibrido(plan.texto, rx.publicas) : await sellarClasico(plan.texto, rx.publicas);
        recibirPaquete(p, anio, h ? 'h' : 'c', paquete);
      }, 150 + Math.random() * Math.min(1500, G.vel * .5));
    }
  }

  /* ---------- QR ---------- */
  function urlCelular() {
    const base = location.origin + location.pathname;
    const extra = urlBroker ? '&u=' + encodeURIComponent(urlBroker) : G.red ? '&b=' + G.red.indice : '';
    return `${base}#s=${sala}${extra}`;
  }
  async function mostrarQR() {
    if (G.fase !== 'lobby' && G.fase !== 'cosecha') return;
    const url = urlCelular();
    const { renderSVG } = await import('../../lib/uqr_0.1.3.js');
    $('qr').innerHTML = renderSVG(url, { border: 1 });
    $('qrUrl').textContent = url.replace(/^https?:\/\//, '');
    const avisos = [];
    if (!G.red) avisos.push('Sin conexión al servidor público: solo funcionan los participantes de práctica.');
    if (/localhost|127\.0\.0\.1|^file:/.test(location.href) && !urlBroker) avisos.push('Esta dirección es local: abre la versión publicada para que entren los celulares.');
    $('qrAviso').hidden = !avisos.length; $('qrAviso').textContent = avisos.join(' ');
    $('lobby').hidden = false;
  }
  function cerrarQR() { $('lobby').hidden = true; }

  /* ---------- controles ---------- */
  document.querySelectorAll('.z').forEach(b => b.addEventListener('click', () => {
    if (G.fase !== 'lobby') return;
    document.querySelectorAll('.z').forEach(o => o.classList.toggle('on', o === b));
    G.zModo = b.dataset.z; G.z = zDe(G.zModo); pintarCabecera();
  }));
  $('vel').addEventListener('change', e => { G.vel = +e.target.value; });
  $('btnIniciar').addEventListener('click', iniciar);
  $('btnQR').addEventListener('click', () => $('lobby').hidden ? mostrarQR() : cerrarQR());
  $('cerrarQR').addEventListener('click', cerrarQR);
  $('lobby').addEventListener('click', e => { if (e.target === $('lobby')) cerrarQR(); });
  $('cerrarFinal').addEventListener('click', () => { $('final').hidden = true; });
  $('btnReset').addEventListener('click', () => { if (confirm('¿Reiniciar la ronda? Se borra todo.')) { G.red?.limpiar('estado'); location.reload(); } });
  addEventListener('keydown', e => {
    if (e.target.matches('input,select,textarea')) return;
    if (e.key === 'q' || e.key === 'Q') { $('lobby').hidden ? mostrarQR() : cerrarQR(); }
    else if (e.key === 'Escape') { cerrarQR(); $('final').hidden = true; }
    else if (e.key === ' ') { e.preventDefault(); iniciar(); }
    else if ((e.key === 'f' || e.key === 'F') && G.fase === 'fin') mostrarFinal();
    else if (e.key === 'b' || e.key === 'B') $('btnBots').click();
  });

  pintarCabecera(); alto();

  /* ---------- red ---------- */
  const srv = $('srv');
  try {
    G.red = await abrirSala(sala, { url: urlBroker });
    srv.textContent = G.red.servidor.nombre + ' (público)'; srv.className = 'srv ok';
    G.red.alCambiar(ok => { srv.className = 'srv ' + (ok ? 'ok' : 'mal'); });
    G.red.send('llaves', rx.publicas, { retener: true, qos: 1 });
    publicarEstado();
    G.red.on('hola', d => { if (d && typeof d.id === 'string' && /^[a-z0-9]{6,16}$/.test(d.id)) registrar(d.id, d.nombre); });
    G.red.on('mig', d => { const p = d && G.gente.get(d.id); if (p) migracion(p, d.inicio); });
    const cuota = new Map();
    G.red.on('paq', d => {
      const p = d && G.gente.get(d.id); if (!p || p.bot) return;
      const n = (cuota.get(d.id) || 0) + 1; cuota.set(d.id, n); if (n > COLS + 4) return;
      if ((d.modo === 'c' || d.modo === 'h') && d.paquete && typeof d.paquete === 'object') recibirPaquete(p, +d.anio, d.modo, d.paquete);
    });
  } catch (e) {
    console.error(e);
    srv.textContent = 'sin servidor público · modo práctica'; srv.className = 'srv mal';
  }
  mostrarQR();
}

/* =================================================================== */
/* ============================ CELULAR ============================== */
/* =================================================================== */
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
  if (!id) { id = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(36).padStart(2, '0')).join('').replace(/[^a-z0-9]/g, '').slice(0, 10).padEnd(8, 'a'); guardar('cosecha-id-' + sala, id); }
  const M = { llaves: null, sis: null, secreto: leer('cosecha-sec-' + sala), nombre: leer('cosecha-nom-' + sala), fase: 'lobby', anio: A0, enviado: 0, migInicio: null, migListo: null, red: null };

  document.querySelectorAll('.chips button').forEach(b => b.addEventListener('click', () => { const i = $('cSecreto'); i.value = b.dataset.t; i.focus(); }));

  try {
    const b = P.get('b'), u = P.get('u');
    M.red = await abrirSala(sala, { indice: b !== null && SERVIDORES[+b] ? +b : null, url: u || null });
  } catch (e) {
    console.error(e);
    return estadoRed('No se pudo conectar. Prueba con datos móviles y vuelve a escanear.', 'mal');
  }
  const R = M.red;
  estadoRed('Conectado · por ' + R.servidor.nombre + ', un servidor público', 'ok');
  R.alCambiar(ok => estadoRed(ok ? 'Conectado · ' + R.servidor.nombre : 'Reconectando…', ok ? 'ok' : 'mal'));

  R.on('llaves', d => {
    try { if (deB64(d.x).length === 32 && deB64(d.kem).length === 1184) { M.llaves = d; $('cEntrar').disabled = false; } } catch {}
  });
  R.on('asig/' + id, d => {
    const s = SISTEMAS.find(s => s[0] === d?.sis); if (!s) return;
    M.sis = s;
    $('cSisId').textContent = s[0]; $('cSisNom').textContent = s[1];
    $('cX').textContent = s[2]; $('cY').textContent = s[3];
    $('fEntrar').hidden = true; if (!M.terminado) $('cJuego').hidden = false;
    pintar();
  });
  R.on('estado', d => {
    if (!d || typeof d.anio !== 'number') return;
    M.fase = d.fase; M.anio = d.anio;
    pintar();
    if (M.fase === 'cosecha') enviarAnio();
  });
  R.on('ver/' + id, d => d && veredicto(d));

  function entrar() {
    R.send('hola', { id, nombre: M.nombre }, { qos: 1 });
  }
  $('fEntrar').addEventListener('submit', e => {
    e.preventDefault();
    const n = $('cNombre').value.trim(), s = $('cSecreto').value.trim();
    if (!n || !s || !M.llaves) return;
    M.nombre = n.slice(0, 16); M.secreto = s.slice(0, 60);
    guardar('cosecha-nom-' + sala, M.nombre); guardar('cosecha-sec-' + sala, M.secreto);
    $('cEntrar').disabled = true; $('cEntrar').textContent = 'Entrando…';
    entrar();
  });
  if (M.nombre && M.secreto) { $('cNombre').value = M.nombre; $('cSecreto').value = M.secreto; entrar(); }

  $('cMigrar').addEventListener('click', () => {
    if (M.migInicio !== null || !M.sis) return;
    M.migInicio = M.anio; M.migListo = M.anio + M.sis[3];
    R.send('mig', { id, inicio: M.migInicio }, { qos: 1 });
    navigator.vibrate?.(40);
    pintar();
  });

  function pintar() {
    if (!M.sis) return;
    $('cAnio').textContent = M.anio;
    const h = M.migListo !== null && M.anio >= M.migListo;
    const m = $('cModo');
    if (h) { m.className = 'modo h'; m.textContent = 'enviando con ML-KEM-768'; }
    else if (M.migInicio !== null) { m.className = 'modo m'; m.textContent = 'migrando · aún X25519'; }
    else { m.className = 'modo c'; m.textContent = 'enviando con X25519'; }
    const bt = $('cMigrar');
    bt.disabled = M.migInicio !== null || (M.fase !== 'lobby' && M.fase !== 'cosecha');
    bt.textContent = M.migInicio === null ? 'Migrar a ML-KEM-768' : h ? 'Migración terminada ✓' : 'Migrando…';
    const pr = $('cProg');
    if (M.migInicio !== null) {
      pr.hidden = false;
      const total = M.sis[3], hecho = Math.min(total, M.anio - M.migInicio);
      pr.querySelector('i').style.width = (hecho / total * 100) + '%';
      pr.querySelector('span').textContent = h ? `listo en ${M.migListo}` : `${hecho} de ${total} años · listo en ${M.migListo}`;
      if (h && !M.avisado) { M.avisado = true; navigator.vibrate?.([60, 40, 60]); }
    }
    $('cAyuda').textContent = M.fase === 'lobby'
      ? 'Cuando empiece, tu celular enviará tu secreto cifrado cada año. Nadie sabe cuándo llega el Q-Day.'
      : M.fase === 'cosecha' ? 'Cada año tu celular envía tu secreto cifrado. El espía guarda una copia de todo.'
      : 'Llegó el Q-Day. Mira la pantalla.';
  }

  async function enviarAnio() {
    if (!M.sis || !M.llaves || !M.secreto || M.anio <= M.enviado) return;
    const anio = M.anio; M.enviado = anio;
    await esperar(100 + Math.random() * 900);
    if (M.fase !== 'cosecha' || M.anio !== anio) return;
    const h = M.migListo !== null && anio >= M.migListo;
    const paquete = h ? await sellarHibrido(M.secreto, M.llaves) : await sellarClasico(M.secreto, M.llaves);
    R.send('paq', { id, anio, modo: h ? 'h' : 'c', paquete });
    const li = document.createElement('li'); if (h) li.className = 'h';
    li.textContent = `${anio} · ${h ? 'ML-KEM-768' : 'X25519'} · ${num(bytes(paquete))} B · el espía lo copió`;
    $('cLog').prepend(li);
    while ($('cLog').children.length > 6) $('cLog').lastChild.remove();
  }

  function veredicto(d) {
    M.terminado = true;
    $('cJuego').hidden = true;
    const v = $('cVer'); v.hidden = false; v.className = 'ver ' + d.tipo;
    $('vAnio').textContent = `Q-Day · ${d.z}`;
    const t = $('vTit'), p = $('vTxt'), q = $('vSecreto');
    if (d.tipo === 'leido') {
      t.textContent = 'Leyeron tu secreto';
      p.textContent = `El espía guardaba tu tráfico desde ${d.primero}. En ${d.z} lo abrió con Shor. Tu secreto debía durar ${d.x} años y todavía valía.`;
      q.hidden = false; q.textContent = '“' + (M.secreto || '') + '”';
      navigator.vibrate?.([200, 80, 200, 80, 400]);
    } else if (d.tipo === 'tarde') {
      t.textContent = 'Migraste, pero tarde';
      p.textContent = `Desde ${d.migro} tu tráfico quedó sellado con ML-KEM. Pero lo que enviaste entre ${d.primero} y ${d.ultimo} ya estaba en el disco del espía.`;
      q.hidden = false; q.textContent = '“' + (M.secreto || '') + '”';
      navigator.vibrate?.([200, 80, 200]);
    } else {
      t.textContent = 'Sobreviviste';
      const pq = d.expirados === 1 ? '1 paquete viejo' : `${d.expirados} paquetes viejos`;
      p.textContent = d.expirados && d.sellados ? `El espía abrió ${pq}, pero tu secreto ya había caducado. Lo demás sigue sellado con ML-KEM.`
        : d.expirados ? `El espía abrió ${pq}, pero tu secreto ya había caducado (x = ${d.x} años).`
        : 'Todo tu tráfico sigue sellado con ML-KEM.';
      q.hidden = true;
      navigator.vibrate?.(80);
    }
    const s = d.x + d.y, zz = d.z - A0;
    $('vMosca').textContent = `Mosca · x + y = ${d.x} + ${d.y} = ${s} ${s > zz ? '>' : '≤'} z = ${zz}`;
  }
}
