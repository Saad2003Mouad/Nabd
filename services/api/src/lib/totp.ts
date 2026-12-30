import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function mfaCipherKey(): Buffer {
  const secret = process.env.NABD_MFA_ENCRYPTION_KEY?.trim() || process.env.NABD_SESSION_SECRET?.trim() || '';
  if (secret.length < 16) {
    throw new Error('MFA_ENCRYPTION_SECRET_MISSING');
  }
  return createHash('sha256').update(`nabd-mfa-v1:${secret}`).digest();
}

export function encodeBase32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function encryptMfaSecret(secretBase32: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', mfaCipherKey(), iv);
  const encrypted = Buffer.concat([cipher.update(secretBase32, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptMfaSecret(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split('.');
  if (!ivB64 || !tagB64 || !dataB64) throw new Error('INVALID_ENCRYPTED_MFA');
  const decipher = createDecipheriv('aes-256-gcm', mfaCipherKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
}

function decodeBase32(base32: string): Buffer {
  const clean = base32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function verifyTotpCode(secretBase32: string, code: string, now = Date.now()): boolean {
  const clean = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  const key = decodeBase32(secretBase32);
  const currentStep = Math.floor(now / 30_000);
  for (const offset of [-1, 0, 1]) {
    const counter = currentStep + offset;
    const msg = Buffer.alloc(8);
    msg.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
    msg.writeUInt32BE(counter >>> 0, 4);
    const hmac = createHmac('sha1', key).update(msg).digest();
    const pos = hmac[hmac.length - 1] & 0x0f;
    const binary =
      ((hmac[pos] & 0x7f) << 24)
      | ((hmac[pos + 1] & 0xff) << 16)
      | ((hmac[pos + 2] & 0xff) << 8)
      | (hmac[pos + 3] & 0xff);
    const otp = String(binary % 1_000_000).padStart(6, '0');
    if (otp === clean) return true;
  }
  return false;
}
