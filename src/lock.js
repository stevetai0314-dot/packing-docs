// 交接檔加密：AES-GCM，金鑰由密碼經 PBKDF2 算出。密碼不存在檔案裡，忘了就打不開
const TYPE = 'packing-docs-locked', ROUNDS = 600000;
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // 去掉容易看錯的 0 O 1 I L
const clean = p => String(p).replace(/[\s-]/g, '').toUpperCase();

const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
const raw = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

async function keyOf(password, salt, use) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clean(password)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name:'PBKDF2', hash:'SHA-256', salt, iterations: ROUNDS }, base, { name:'AES-GCM', length:256 }, false, [use]);
}

export async function lock(text, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, await keyOf(password, salt, 'encrypt'), new TextEncoder().encode(text));
  return JSON.stringify({ type: TYPE, v: 1, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) });
}

export function isLocked(text) {
  try { return JSON.parse(text)?.type === TYPE; } catch { return false; }
}

export async function unlock(text, password) {
  try {
    const j = JSON.parse(text);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name:'AES-GCM', iv: raw(j.iv) }, await keyOf(password, raw(j.salt), 'decrypt'), raw(j.data)));
  } catch { return null; }
}

export function newPassword() {
  let s = '';
  while (s.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && s.length < 8) s += LETTERS[b % 31];
  return s.slice(0, 4) + '-' + s.slice(4);
}
