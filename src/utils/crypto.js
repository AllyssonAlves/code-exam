/**
 * Gera o hash SHA-256 em hexadecimal de uma senha usando Web Crypto API.
 */
export async function hashPassword(plainText) {
  const encoder = new TextEncoder();
  const data = encoder.encode(String(plainText ?? ''));
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPassword(plainText, expectedHash) {
  if (!plainText || !expectedHash) return false;
  const computed = await hashPassword(plainText);
  return computed === expectedHash;
}

/**
 * Gera uma senha legível e segura para o professor entregar ao aluno.
 */
export function generateReadablePassword(length = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const randomValues = new Uint32Array(length);
  crypto.getRandomValues(randomValues);
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += chars[randomValues[i] % chars.length];
  }
  return result;
}
