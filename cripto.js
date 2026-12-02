// Criptografía REAL de La Bóveda del 2036.
// Clásico:  X25519 + HKDF-SHA256 + AES-256-GCM   (WebCrypto del navegador)
// Híbrido:  X25519 + ML-KEM-768 (FIPS 203) + HKDF-SHA256 + AES-256-GCM   (@noble/post-quantum)
import { ml_kem768 } from './lib/_noble_post-quantum_0.7.1_ml-kem.js.js';

const S = crypto.subtle;
const te = new TextEncoder();
const td = new TextDecoder();

export const hex = (u8, n = 0) => {
  const h = Array.from(u8, b => b.toString(16).padStart(2, '0')).join('');
  return n && h.length > n * 2 ? h.slice(0, n * 2) + '…' : h;
};
export const b64 = u8 => btoa(String.fromCharCode(...u8));
export const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const unir = (...partes) => {
  const out = new Uint8Array(partes.reduce((t, p) => t + p.length, 0));
  let i = 0;
  for (const p of partes) { out.set(p, i); i += p.length; }
  return out;
};

async function x25519Par() {
  const par = await S.generateKey({ name: 'X25519' }, true, ['deriveBits']);
  return { priv: par.privateKey, pub: new Uint8Array(await S.exportKey('raw', par.publicKey)) };
}
async function x25519Secreto(priv, pubBytes) {
  const pub = await S.importKey('raw', pubBytes, { name: 'X25519' }, false, []);
  return new Uint8Array(await S.deriveBits({ name: 'X25519', public: pub }, priv, 256));
}
async function hkdf(material, etiqueta) {
  const k = await S.importKey('raw', material, 'HKDF', false, ['deriveBits']);
  const bits = await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode(etiqueta) }, k, 256);
  return new Uint8Array(bits);
}
async function aes(modo, llave, iv, datos) {
  const k = await S.importKey('raw', llave, 'AES-GCM', false, [modo]);
  const r = modo === 'encrypt' ? await S.encrypt({ name: 'AES-GCM', iv }, k, datos) : await S.decrypt({ name: 'AES-GCM', iv }, k, datos);
  return new Uint8Array(r);
}

// ---- Receptor (la laptop): publica dos llaves públicas ----
export async function crearReceptor() {
  const x = await x25519Par();
  const kem = ml_kem768.keygen();
  return {
    x, kem,
    publicas: { x: x.pub, kem: kem.publicKey }
  };
}

// ---- Emisor (celular o laptop): cifra el mismo secreto con los dos candados ----
export async function cifrar(texto, publicas) {
  const msg = te.encode(texto);

  // Candado de HOY
  const e1 = await x25519Par();
  const ss1 = await x25519Secreto(e1.priv, publicas.x);
  const k1 = await hkdf(ss1, 'boveda-clasico');
  const iv1 = crypto.getRandomValues(new Uint8Array(12));
  const c1 = await aes('encrypt', k1, iv1, msg);

  // Candado POST-CUÁNTICO (híbrido)
  const e2 = await x25519Par();
  const ssX = await x25519Secreto(e2.priv, publicas.x);
  const { cipherText: kemCt, sharedSecret: ssK } = ml_kem768.encapsulate(publicas.kem);
  const k2 = await hkdf(unir(ssK, ssX), 'boveda-hibrido');
  const iv2 = crypto.getRandomValues(new Uint8Array(12));
  const c2 = await aes('encrypt', k2, iv2, msg);

  return {
    paquete: {
      clasico: { e: b64(e1.pub), iv: b64(iv1), c: b64(c1) },
      hibrido: { e: b64(e2.pub), kem: b64(kemCt), iv: b64(iv2), c: b64(c2) }
    },
    // Lo que ocurre dentro del emisor: solo para el "Modo Rayos X"
    traza: { msg, ss1, k1, ssX, ssK, k2 }
  };
}

export const bytesSobre = p => ({
  clasico: deB64(p.clasico.e).length + deB64(p.clasico.iv).length + deB64(p.clasico.c).length,
  hibrido: deB64(p.hibrido.e).length + deB64(p.hibrido.kem).length + deB64(p.hibrido.iv).length + deB64(p.hibrido.c).length
});

// ---- Receptor legítimo: abre ambos candados (y deja la traza para el Rayos X) ----
export async function abrirLegitimo(p, rx) {
  const ss1 = await x25519Secreto(rx.x.priv, deB64(p.clasico.e));
  const k1 = await hkdf(ss1, 'boveda-clasico');
  const m1 = await aes('decrypt', k1, deB64(p.clasico.iv), deB64(p.clasico.c));
  const ssX = await x25519Secreto(rx.x.priv, deB64(p.hibrido.e));
  const ssK = ml_kem768.decapsulate(deB64(p.hibrido.kem), rx.kem.secretKey);
  const k2 = await hkdf(unir(ssK, ssX), 'boveda-hibrido');
  const m2 = await aes('decrypt', k2, deB64(p.hibrido.iv), deB64(p.hibrido.c));
  return { t1: td.decode(m1), t2: td.decode(m2), msg: m1, ss1, k1, ssX, ssK, k2 };
}

// ---- El espía en 2036 con un computador cuántico (CRQC) simulado ----
// Igual que el experimento E4 del informe: el "oráculo de Shor" entrega la llave
// privada de X25519 (un CRQC real la calcularía con el algoritmo de Shor),
// pero NO puede entregar la de ML-KEM, porque Shor no sirve contra retículos.
export async function ataqueCuantico(p, oraculoShor) {
  const privX = oraculoShor();
  // 1) Candado de hoy: Shor -> llave privada -> secreto -> mensaje
  const ss1 = await x25519Secreto(privX, deB64(p.clasico.e));
  const k1 = await hkdf(ss1, 'boveda-clasico');
  const texto = td.decode(await aes('decrypt', k1, deB64(p.clasico.iv), deB64(p.clasico.c)));

  // 2) Candado post-cuántico: tiene la mitad X25519, pero le falta el secreto ML-KEM.
  const ssX = await x25519Secreto(privX, deB64(p.hibrido.e));
  const adivinado = crypto.getRandomValues(new Uint8Array(32)); // su mejor intento
  let resiste = false, error = '';
  try {
    await aes('decrypt', await hkdf(unir(adivinado, ssX), 'boveda-hibrido'), deB64(p.hibrido.iv), deB64(p.hibrido.c));
  } catch (e) { resiste = true; error = e.name || 'OperationError'; }
  return { texto, k1, ss1, ssX, resiste, error };
}
