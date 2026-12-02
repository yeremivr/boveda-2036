// COSECHA · criptografía real (todo ocurre en el navegador de cada participante).
// Candado de hoy:   X25519 → HKDF-SHA256 → AES-256-GCM            (WebCrypto)
// Candado híbrido:  X25519 + ML-KEM-768 (FIPS 203) → HKDF → AES-256-GCM   (@noble/post-quantum)
import { ml_kem768 } from '../lib/_noble_post-quantum_0.7.1_ml-kem.js.js';

const S = crypto.subtle;
const te = new TextEncoder();
const td = new TextDecoder();

export const b64 = u8 => btoa(String.fromCharCode(...u8));
export const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const hex = (u8, n = 0) => {
  const h = Array.from(u8, b => b.toString(16).padStart(2, '0')).join('');
  return n && h.length > n * 2 ? h.slice(0, n * 2) : h;
};
const unir = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };

export async function soportaX25519() {
  try { await S.generateKey({ name: 'X25519' }, false, ['deriveBits']); return true; } catch { return false; }
}
async function par() {
  const k = await S.generateKey({ name: 'X25519' }, true, ['deriveBits']);
  return { priv: k.privateKey, pub: new Uint8Array(await S.exportKey('raw', k.publicKey)) };
}
async function dh(priv, pubBytes) {
  const pub = await S.importKey('raw', pubBytes, { name: 'X25519' }, false, []);
  return new Uint8Array(await S.deriveBits({ name: 'X25519', public: pub }, priv, 256));
}
async function hkdf(material, info) {
  const k = await S.importKey('raw', material, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode(info) }, k, 256));
}
async function aes(modo, llave, iv, datos) {
  const k = await S.importKey('raw', llave, 'AES-GCM', false, [modo]);
  return new Uint8Array(modo === 'encrypt'
    ? await S.encrypt({ name: 'AES-GCM', iv }, k, datos)
    : await S.decrypt({ name: 'AES-GCM', iv }, k, datos));
}

// Receptor legítimo (la pantalla): publica una llave X25519 y una ML-KEM-768.
export async function crearReceptor() {
  const x = await par();
  const kem = ml_kem768.keygen();
  return { x, kem, publicas: { x: b64(x.pub), kem: b64(kem.publicKey) } };
}

// Lo que hace el celular cada año.
export async function sellarClasico(texto, pub) {
  const e = await par();
  const k = await hkdf(await dh(e.priv, deB64(pub.x)), 'cosecha-clasico');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { e: b64(e.pub), iv: b64(iv), c: b64(await aes('encrypt', k, iv, te.encode(texto))) };
}
export async function sellarHibrido(texto, pub) {
  const e = await par();
  const ssX = await dh(e.priv, deB64(pub.x));
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(deB64(pub.kem));
  const k = await hkdf(unir(sharedSecret, ssX), 'cosecha-hibrido');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { e: b64(e.pub), kem: b64(cipherText), iv: b64(iv), c: b64(await aes('encrypt', k, iv, te.encode(texto))) };
}
export const bytes = p => Object.values(p).reduce((t, v) => t + deB64(v).length, 0);
export function valido(p, modo) {
  try {
    const L = s => deB64(s).length;
    const base = L(p.e) === 32 && L(p.iv) === 12 && L(p.c) > 16 && L(p.c) <= 16 + 240;
    return modo === 'h' ? base && L(p.kem) === 1088 : base && p.kem === undefined;
  } catch { return false; }
}

// ---- El espía en el Q-Day ----
// El "oráculo de Shor" entrega la llave privada X25519 del receptor, lo que un CRQC
// real calcularía con el algoritmo de Shor a partir de la llave pública (simulado, como el E4 del informe).
// Shor no sirve contra retículos: no existe oráculo para ML-KEM.
export async function shorClasico(p, privX) {
  const k = await hkdf(await dh(privX, deB64(p.e)), 'cosecha-clasico');
  return td.decode(await aes('decrypt', k, deB64(p.iv), deB64(p.c)));
}
export async function shorHibrido(p, privX) {
  const ssX = await dh(privX, deB64(p.e));                  // esta mitad sí cae
  const intento = crypto.getRandomValues(new Uint8Array(32)); // la mitad ML-KEM: solo puede adivinar
  try {
    await aes('decrypt', await hkdf(unir(intento, ssX), 'cosecha-hibrido'), deB64(p.iv), deB64(p.c));
    return 'abierto';
  } catch (e) { return e.name || 'OperationError'; }
}
